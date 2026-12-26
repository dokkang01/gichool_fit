import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BookOpen, Loader2, Play, Trash2 } from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  deleteAnalysisWithAttempts,
  listAnalysesPage,
  listAttemptsForAnalysis,
} from '../lib/firestoreService';
import { getKoreanFirestoreError } from '../lib/authErrors';
import type { AnalysisRecord, AttemptRecord } from '../types';

interface HistoryScreenProps {
  uid: string;
  onOpenAnalysis: (analysis: AnalysisRecord) => void;
  onStartQuiz: (analysis: AnalysisRecord) => void;
  onNavigateHome: () => void;
}

function formatDateTime(ms: number): string {
  return new Intl.DateTimeFormat('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function HistoryScreen({
  uid,
  onOpenAnalysis,
  onStartQuiz,
  onNavigateHome,
}: HistoryScreenProps) {
  const [analyses, setAnalyses] = useState<AnalysisRecord[]>([]);
  const [lastDoc, setLastDoc] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [attemptsLoading, setAttemptsLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AnalysisRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const selectedAnalysis = useMemo(
    () => analyses.find((a) => a.id === selectedId) ?? null,
    [analyses, selectedId]
  );

  // Load first 10 analyses on mount
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await listAnalysesPage(uid, null);
        if (!active) return;
        setAnalyses(res.items);
        setLastDoc(res.lastDoc);
        setHasMore(res.hasMore);
        if (res.items.length > 0) {
          setSelectedId(res.items[0].id);
        }
      } catch (err) {
        if (!active) return;
        setErrorMsg(getKoreanFirestoreError(err, '분석 기록을 불러오지 못했습니다.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [uid]);

  // Load up to 10 attempts for selected analysis
  useEffect(() => {
    if (!selectedId) {
      setAttempts([]);
      return;
    }
    let active = true;
    const loadAttempts = async () => {
      setAttemptsLoading(true);
      try {
        const items = await listAttemptsForAnalysis(uid, selectedId);
        if (!active) return;
        setAttempts(items);
      } catch (err) {
        if (!active) return;
        setErrorMsg(getKoreanFirestoreError(err, '퀴즈 시도 기록을 불러오지 못했습니다.'));
      } finally {
        if (active) setAttemptsLoading(false);
      }
    };
    void loadAttempts();
    return () => {
      active = false;
    };
  }, [uid, selectedId]);

  // Allow Escape key to dismiss delete confirmation dialog
  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deleting]);

  const handleLoadMore = async () => {
    if (!lastDoc || loadingMore) return;
    setLoadingMore(true);
    setErrorMsg('');
    try {
      const res = await listAnalysesPage(uid, lastDoc);
      setAnalyses((prev) => [...prev, ...res.items]);
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err) {
      setErrorMsg(getKoreanFirestoreError(err, '기록을 더 불러오지 못했습니다.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setErrorMsg('');
    try {
      await deleteAnalysisWithAttempts(uid, deleteTarget.id);
      const remaining = analyses.filter((a) => a.id !== deleteTarget.id);
      setAnalyses(remaining);
      if (selectedId === deleteTarget.id) {
        setSelectedId(remaining[0]?.id ?? null);
      }
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(getKoreanFirestoreError(err, '기록 삭제에 실패했습니다. 다시 시도해 주세요.'));
    } finally {
      setDeleting(false);
    }
  };

  const chartData = useMemo(() => {
    return [...attempts]
      .sort((a, b) => a.completedAtMs - b.completedAtMs)
      .map((a, idx) => ({
        label: `${idx + 1}회차`,
        score: a.score,
        modeLabel: a.mode === 'wrong_only' ? '오답 풀이' : '전체 풀이',
      }));
  }, [attempts]);

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-2">
            내 기록
          </h1>
          <p className="text-sm text-slate-600">
            저장된 분석을 다시 열 때는 AI를 다시 호출하지 않습니다. 최근 10개씩 표시됩니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateHome}
          className="h-10 px-4 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          새 자료 분석
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-900"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-500 gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-[#142A52]" aria-hidden="true" />
          <p className="text-sm">기록을 불러오는 중입니다...</p>
        </div>
      ) : analyses.length === 0 ? (
        <div className="border border-slate-200 rounded-xl p-12 text-center bg-[#F7F9FC]">
          <BookOpen className="w-7 h-7 text-slate-400 mx-auto mb-3" aria-hidden="true" />
          <p className="text-base font-semibold text-slate-900 mb-1.5">
            아직 저장된 분석 기록이 없습니다
          </p>
          <p className="text-sm text-slate-600 mb-6">
            강의자료 PDF를 업로드해 첫 분석과 퀴즈를 시작해 보세요.
          </p>
          <button
            type="button"
            onClick={onNavigateHome}
            className="h-11 px-5 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors cursor-pointer"
          >
            분석 시작하러 가기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Analysis list */}
          <div className="lg:col-span-5 space-y-3">
            {analyses.map((item) => {
              const isSelected = item.id === selectedId;
              return (
                <article
                  key={item.id}
                  onClick={() => setSelectedId(item.id)}
                  className={`border rounded-xl p-4 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#142A52] bg-[#F4F7FB]/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <h2 className="text-sm font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mb-3">
                    {formatDateTime(item.createdAtMs)} · 개념 {item.concepts.length}개 ·{' '}
                    {item.hasPastExams ? `기출 ${item.examFileNames.length}개` : '강의자료만'}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAnalysis(item);
                      }}
                      className="px-3 py-1.5 text-xs font-medium text-[#142A52] bg-white border border-slate-300 hover:border-[#142A52]/40 rounded-md transition-colors cursor-pointer"
                    >
                      다시 열기
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onStartQuiz(item);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-md transition-colors cursor-pointer"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                      <span>퀴즈 풀기</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`${item.title} 삭제`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(item);
                      }}
                      className="ml-auto p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}

            {hasMore && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="w-full h-11 text-sm font-medium text-[#142A52] border border-slate-300 hover:bg-[#F4F7FB] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {loadingMore ? '불러오는 중...' : '더 보기'}
              </button>
            )}
          </div>

          {/* Right: Selected analysis attempt score trend */}
          <div className="lg:col-span-7 border border-slate-200 rounded-xl p-6 bg-white">
            {selectedAnalysis ? (
              <>
                <div className="pb-4 mb-5 border-b border-slate-100">
                  <p className="text-xs text-slate-500 mb-1">선택한 분석의 점수 변화</p>
                  <h2 className="text-lg font-bold text-slate-900">
                    {selectedAnalysis.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 truncate">
                    {selectedAnalysis.lectureFileName}
                  </p>
                </div>

                {attemptsLoading ? (
                  <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin text-[#142A52]" aria-hidden="true" />
                    <span>풀이 기록 불러오는 중...</span>
                  </div>
                ) : attempts.length === 0 ? (
                  <div className="py-10 text-center">
                    <p className="text-sm text-slate-600 mb-4">
                      아직 완료한 퀴즈 기록이 없습니다.
                    </p>
                    <button
                      type="button"
                      onClick={() => onStartQuiz(selectedAnalysis)}
                      className="h-10 px-4 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors cursor-pointer"
                    >
                      첫 퀴즈 풀기
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="w-full h-56 mb-6">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 12, fill: '#475569' }}
                            stroke="#CBD5E1"
                          />
                          <YAxis
                            domain={[0, 100]}
                            tick={{ fontSize: 12, fill: '#475569' }}
                            stroke="#CBD5E1"
                          />
                          <Tooltip
                            formatter={(val) => [`${String(val ?? 0)}점`, '점수']}
                            contentStyle={{
                              borderRadius: '8px',
                              border: '1px solid #CBD5E1',
                              fontSize: '12px',
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="score"
                            stroke="#142A52"
                            strokeWidth={2.5}
                            dot={{ r: 4, fill: '#142A52' }}
                            activeDot={{ r: 6 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    <h3 className="text-sm font-semibold text-slate-900 mb-3">
                      최근 풀이 목록 ({attempts.length})
                    </h3>
                    <div className="divide-y divide-slate-100">
                      {attempts.map((att) => (
                        <div
                          key={att.id}
                          className="py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <div>
                            <span className="font-medium text-slate-900">
                              {att.mode === 'wrong_only' ? '오답 풀이' : '전체 풀이'}
                            </span>
                            <span className="text-xs text-slate-500 ml-2">
                              {formatDateTime(att.completedAtMs)}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 tabular-nums">
                            <span className="text-xs text-slate-600">
                              {att.correctCount}/{att.totalQuestions}
                            </span>
                            <span className="font-mono font-semibold text-[#142A52]">
                              {att.score}점
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500 py-12 text-center">
                왼쪽 목록에서 분석 항목을 선택하세요.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
        >
          <div className="max-w-sm w-full bg-white rounded-xl border border-slate-200 p-6 shadow-xl">
            <h2 id="delete-modal-title" className="text-lg font-bold text-slate-900 mb-2">
              분석 기록을 삭제할까요?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              “{deleteTarget.title}” 분석 결과와 이 분석에 저장된 모든 퀴즈 풀이 기록이 함께 삭제됩니다. 삭제 후에는 되돌릴 수 없습니다.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                취소
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="h-10 px-4 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                <span>삭제하기</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
