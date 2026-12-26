import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { auth } from './lib/firebase';
import {
  getAnalysisById,
  saveAnalysis,
  saveAttempt,
} from './lib/firestoreService';
import { getKoreanFirestoreError } from './lib/authErrors';
import { SAMPLE_ANALYSIS } from './data/sampleData';
import type {
  AnalysisPayload,
  AnalysisRecord,
  AppRoute,
  AttemptMode,
  QuizAnswerRecord,
  QuizQuestion,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { AuthScreen } from './components/AuthScreen';
import { HomeScreen } from './components/HomeScreen';
import { AnalysisScreen } from './components/AnalysisScreen';
import { QuizScreen } from './components/QuizScreen';
import { ResultScreen } from './components/ResultScreen';
import { HistoryScreen } from './components/HistoryScreen';

function parseLocation(): AppRoute {
  const path = window.location.pathname;
  if (path === '/login' || path === '/') return { view: 'login' };
  if (path === '/home') return { view: 'home' };
  if (path === '/history') return { view: 'history' };
  if (path === '/sample') return { view: 'analysis', isSample: true };
  const analysisMatch = path.match(/^\/analysis\/([a-zA-Z0-9_-]+)$/);
  if (analysisMatch) {
    return { view: 'analysis', analysisId: analysisMatch[1], isSample: false };
  }
  return { view: 'home' };
}

function createId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [route, setRoute] = useState<AppRoute>({ view: 'login' });

  // Active study session state
  const [activeAnalysis, setActiveAnalysis] = useState<AnalysisRecord | null>(null);
  const [pendingAnalysisPayload, setPendingAnalysisPayload] = useState<{
    id: string;
    payload: AnalysisPayload;
  } | null>(null);
  const [analysisSaveError, setAnalysisSaveError] = useState('');
  const [analysisSaving, setAnalysisSaving] = useState(false);

  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizMode, setQuizMode] = useState<AttemptMode>('full');
  const [quizAnswers, setQuizAnswers] = useState<QuizAnswerRecord[]>([]);
  const [pendingAttempt, setPendingAttempt] = useState<{
    id: string;
    analysisId: string;
    mode: AttemptMode;
    score: number;
    correctCount: number;
    totalQuestions: number;
    weakConcepts: string[];
    answers: QuizAnswerRecord[];
  } | null>(null);
  const [attemptSaveError, setAttemptSaveError] = useState('');
  const [attemptSaving, setAttemptSaving] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);

  const pushPath = useCallback((path: string, replace = false) => {
    if (window.location.pathname !== path) {
      if (replace) {
        window.history.replaceState({}, '', path);
      } else {
        window.history.pushState({}, '', path);
      }
    }
  }, []);

  // Auth listener enforcing strict auth gate across all direct URLs
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      const current = parseLocation();
      if (!currentUser) {
        // Logged-out users are strictly redirected to /login regardless of entered URL
        setActiveAnalysis(null);
        setQuizQuestions([]);
        setQuizAnswers([]);
        setPendingAnalysisPayload(null);
        setPendingAttempt(null);
        setAnalysisSaveError('');
        setAttemptSaveError('');
        setRoute({ view: 'login' });
        pushPath('/login', true);
      } else {
        if (current.view === 'login') {
          setRoute({ view: 'home' });
          pushPath('/home', true);
        } else if (current.view === 'analysis' && current.isSample) {
          setActiveAnalysis(SAMPLE_ANALYSIS);
          setAnalysisSaveError('');
          setRoute({ view: 'analysis', isSample: true });
        } else {
          setRoute(current);
        }
      }
    });
    return unsubscribe;
  }, [pushPath]);

  // Handle browser back/forward buttons
  useEffect(() => {
    const onPopState = () => {
      if (!user) {
        setRoute({ view: 'login' });
        pushPath('/login', true);
        return;
      }
      const next = parseLocation();
      if (next.view === 'login') {
        setRoute({ view: 'home' });
        pushPath('/home', true);
        return;
      }
      if (next.view === 'analysis' && next.isSample) {
        setActiveAnalysis(SAMPLE_ANALYSIS);
        setAnalysisSaveError('');
      }
      setRoute(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [pushPath, user]);

  // Fetch analysis by ID when landing directly on /analysis/:id
  useEffect(() => {
    if (!authReady || !user) return;
    if (route.view !== 'analysis' || route.isSample || !route.analysisId) return;
    if (activeAnalysis && activeAnalysis.id === route.analysisId) return;

    let active = true;
    const loadDoc = async () => {
      setLoadingAnalysis(true);
      try {
        const fetched = await getAnalysisById(user.uid, route.analysisId!);
        if (!active) return;
        if (!fetched) {
          setRoute({ view: 'history' });
          pushPath('/history', true);
          return;
        }
        setActiveAnalysis(fetched);
        setAnalysisSaveError('');
      } catch {
        if (!active) return;
        setRoute({ view: 'history' });
        pushPath('/history', true);
      } finally {
        if (active) setLoadingAnalysis(false);
      }
    };
    void loadDoc();
    return () => {
      active = false;
    };
  }, [activeAnalysis, authReady, pushPath, route, user]);

  const handleNavigateHome = useCallback(() => {
    setRoute({ view: 'home' });
    pushPath('/home');
  }, [pushPath]);

  const handleNavigateHistory = useCallback(() => {
    setRoute({ view: 'history' });
    pushPath('/history');
  }, [pushPath]);

  const handleOpenSample = useCallback(() => {
    setActiveAnalysis(SAMPLE_ANALYSIS);
    setPendingAnalysisPayload(null);
    setAnalysisSaveError('');
    setAttemptSaveError('');
    setRoute({ view: 'analysis', isSample: true });
    pushPath('/sample');
  }, [pushPath]);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setActiveAnalysis(null);
    setQuizQuestions([]);
    setQuizAnswers([]);
    setPendingAnalysisPayload(null);
    setPendingAttempt(null);
    setAnalysisSaveError('');
    setAttemptSaveError('');
    setRoute({ view: 'login' });
    pushPath('/login', true);
  }, [pushPath]);

  const persistAnalysisOnce = useCallback(
    async (uid: string, analysisId: string, payload: AnalysisPayload) => {
      setAnalysisSaving(true);
      setAnalysisSaveError('');
      try {
        const saved = await saveAnalysis(uid, payload, analysisId);
        setActiveAnalysis(saved);
        setPendingAnalysisPayload(null);
        pushPath(`/analysis/${saved.id}`, true);
        setRoute({ view: 'analysis', analysisId: saved.id, isSample: false });
      } catch (err) {
        setPendingAnalysisPayload({ id: analysisId, payload });
        setAnalysisSaveError(
          getKoreanFirestoreError(
            err,
            '분석 결과를 Firestore에 저장하지 못했습니다. 결과는 화면에 유지됩니다.'
          )
        );
      } finally {
        setAnalysisSaving(false);
      }
    },
    [pushPath]
  );

  const handleAnalysisComplete = useCallback(
    async (payload: AnalysisPayload) => {
      if (!user) return;
      const analysisId = createId('an');

      // Show analysis immediately even before Firestore confirms write
      const optimistic: AnalysisRecord = {
        id: analysisId,
        ownerId: user.uid,
        ...payload,
        createdAtMs: Date.now(),
        isSample: false,
      };
      setActiveAnalysis(optimistic);
      setRoute({ view: 'analysis', analysisId, isSample: false });
      pushPath(`/analysis/${analysisId}`);

      await persistAnalysisOnce(user.uid, analysisId, payload);
    },
    [persistAnalysisOnce, pushPath, user]
  );

  const handleRetrySaveAnalysis = useCallback(() => {
    if (!user || !pendingAnalysisPayload) return;
    void persistAnalysisOnce(
      user.uid,
      pendingAnalysisPayload.id,
      pendingAnalysisPayload.payload
    );
  }, [pendingAnalysisPayload, persistAnalysisOnce, user]);

  const handleOpenSavedAnalysis = useCallback(
    (record: AnalysisRecord) => {
      setActiveAnalysis(record);
      setPendingAnalysisPayload(null);
      setAnalysisSaveError('');
      setRoute({ view: 'analysis', analysisId: record.id, isSample: false });
      pushPath(`/analysis/${record.id}`);
    },
    [pushPath]
  );

  const handleStartQuiz = useCallback(
    (record: AnalysisRecord, mode: AttemptMode = 'full', customQuestions?: QuizQuestion[]) => {
      setActiveAnalysis(record);
      setQuizQuestions(customQuestions ?? record.questions);
      setQuizMode(mode);
      setQuizAnswers([]);
      setPendingAttempt(null);
      setAttemptSaveError('');
      setRoute({
        view: 'quiz',
        analysisId: record.isSample ? undefined : record.id,
        mode,
        isSample: Boolean(record.isSample),
      });
    },
    []
  );

  const persistAttemptOnce = useCallback(
    async (
      uid: string,
      attemptData: NonNullable<typeof pendingAttempt>
    ) => {
      setAttemptSaving(true);
      setAttemptSaveError('');
      try {
        await saveAttempt(
          uid,
          attemptData.analysisId,
          {
            mode: attemptData.mode,
            score: attemptData.score,
            correctCount: attemptData.correctCount,
            totalQuestions: attemptData.totalQuestions,
            weakConcepts: attemptData.weakConcepts,
            answers: attemptData.answers,
          },
          attemptData.id
        );
        setPendingAttempt(null);
      } catch (err) {
        setPendingAttempt(attemptData);
        setAttemptSaveError(
          getKoreanFirestoreError(
            err,
            '퀴즈 결과를 Firestore에 저장하지 못했습니다. 결과는 화면에 유지됩니다.'
          )
        );
      } finally {
        setAttemptSaving(false);
      }
    },
    []
  );

  const handleCompleteQuiz = useCallback(
    (answers: QuizAnswerRecord[]) => {
      if (!activeAnalysis) return;
      setQuizAnswers(answers);
      setRoute({
        view: 'result',
        analysisId: activeAnalysis.isSample ? undefined : activeAnalysis.id,
        isSample: Boolean(activeAnalysis.isSample),
      });

      // Sample mode NEVER writes to Firestore
      if (activeAnalysis.isSample || !user) return;

      // Avoid saving attempt if parent analysis itself failed to save first
      if (pendingAnalysisPayload) {
        setAttemptSaveError(
          '분석 결과가 아직 저장되지 않았습니다. 분석 화면에서 먼저 다시 저장한 뒤 풀이 기록을 저장해 주세요.'
        );
        return;
      }

      const correctCount = answers.filter((a) => a.isCorrect).length;
      const totalQuestions = answers.length || 1;
      const score = Math.round((correctCount / totalQuestions) * 100);
      const weakConcepts = Array.from(
        new Set(answers.filter((a) => !a.isCorrect).map((a) => a.conceptName))
      );

      const attemptData = {
        id: createId('at'),
        analysisId: activeAnalysis.id,
        mode: quizMode,
        score,
        correctCount,
        totalQuestions,
        weakConcepts,
        answers,
      };
      void persistAttemptOnce(user.uid, attemptData);
    },
    [activeAnalysis, pendingAnalysisPayload, persistAttemptOnce, quizMode, user]
  );

  const handleRetrySaveAttempt = useCallback(() => {
    if (!user || !pendingAttempt) return;
    void persistAttemptOnce(user.uid, pendingAttempt);
  }, [pendingAttempt, persistAttemptOnce, user]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-[#142A52]" aria-hidden="true" />
        <p className="text-sm">기출핏을 불러오는 중입니다...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <ErrorBoundary>
        <AuthScreen onAuthSuccess={handleNavigateHome} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-white flex flex-col">
        <Header
          activeView={route.view}
          onNavigateHome={handleNavigateHome}
          onNavigateHistory={handleNavigateHistory}
          onOpenSample={handleOpenSample}
          onSignOut={handleSignOut}
          isBusy={analyzing}
        />

        <div className="flex-1">
          {route.view === 'home' && (
            <HomeScreen
              onAnalysisComplete={handleAnalysisComplete}
              onOpenSample={handleOpenSample}
              analyzing={analyzing}
              setAnalyzing={setAnalyzing}
            />
          )}

          {route.view === 'history' && (
            <HistoryScreen
              uid={user.uid}
              onOpenAnalysis={handleOpenSavedAnalysis}
              onStartQuiz={(rec) => handleStartQuiz(rec, 'full')}
              onNavigateHome={handleNavigateHome}
            />
          )}

          {route.view === 'analysis' &&
            (loadingAnalysis ? (
              <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#142A52]" aria-hidden="true" />
                <p className="text-sm">분석 결과를 불러오는 중입니다...</p>
              </div>
            ) : activeAnalysis ? (
              <AnalysisScreen
                analysis={activeAnalysis}
                saveError={analysisSaveError}
                isSaving={analysisSaving}
                onRetrySave={handleRetrySaveAnalysis}
                onStartQuiz={() => handleStartQuiz(activeAnalysis, 'full')}
                onBackHome={handleNavigateHome}
              />
            ) : null)}

          {route.view === 'quiz' && activeAnalysis && (
            <QuizScreen
              key={`${activeAnalysis.id}-${quizMode}-${quizQuestions.length}`}
              title={activeAnalysis.title}
              questions={quizQuestions}
              mode={quizMode}
              isSample={Boolean(activeAnalysis.isSample)}
              onComplete={handleCompleteQuiz}
              onCancel={() =>
                setRoute({
                  view: 'analysis',
                  analysisId: activeAnalysis.isSample ? undefined : activeAnalysis.id,
                  isSample: Boolean(activeAnalysis.isSample),
                })
              }
            />
          )}

          {route.view === 'result' && activeAnalysis && (
            <ResultScreen
              analysis={activeAnalysis}
              questions={quizQuestions}
              answers={quizAnswers}
              mode={quizMode}
              saveError={attemptSaveError}
              isSaving={attemptSaving}
              onRetrySave={handleRetrySaveAttempt}
              onRetryWrongOnly={(wrongQs) =>
                handleStartQuiz(activeAnalysis, 'wrong_only', wrongQs)
              }
              onRetryFull={() => handleStartQuiz(activeAnalysis, 'full')}
              onBackAnalysis={() =>
                setRoute({
                  view: 'analysis',
                  analysisId: activeAnalysis.isSample ? undefined : activeAnalysis.id,
                  isSample: Boolean(activeAnalysis.isSample),
                })
              }
              onNavigateHistory={handleNavigateHistory}
            />
          )}
        </div>

        <footer className="border-t border-slate-200 py-5 px-4 sm:px-6 text-center text-xs text-slate-500">
          기출핏 · 대학생 시험 대비 개념 분석 및 우선순위 퀴즈 도구
        </footer>
      </div>
    </ErrorBoundary>
  );
}
