import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AnalysisPayload,
  AnalysisRecord,
  AttemptMode,
  AttemptRecord,
  QuizAnswerRecord,
} from '../types';

function createDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) {
    return val.toMillis();
  }
  if (val && typeof val === 'object' && 'seconds' in val && typeof (val as { seconds: unknown }).seconds === 'number') {
    return (val as { seconds: number }).seconds * 1000;
  }
  return Date.now();
}

function mapAnalysisDoc(snap: QueryDocumentSnapshot<DocumentData>): AnalysisRecord {
  const d = snap.data();
  return {
    id: snap.id,
    ownerId: String(d.ownerId ?? ''),
    title: String(d.title ?? '분석 결과'),
    lectureFileName: String(d.lectureFileName ?? ''),
    examFileNames: Array.isArray(d.examFileNames) ? d.examFileNames.map(String) : [],
    hasPastExams: Boolean(d.hasPastExams),
    concepts: Array.isArray(d.concepts) ? d.concepts : [],
    questions: Array.isArray(d.questions) ? d.questions : [],
    createdAtMs: toMillis(d.createdAt),
    isSample: false,
  };
}

function mapAttemptDoc(snap: QueryDocumentSnapshot<DocumentData>): AttemptRecord {
  const d = snap.data();
  return {
    id: snap.id,
    ownerId: String(d.ownerId ?? ''),
    analysisId: String(d.analysisId ?? ''),
    mode: d.mode === 'wrong_only' ? 'wrong_only' : 'full',
    score: typeof d.score === 'number' ? d.score : 0,
    correctCount: typeof d.correctCount === 'number' ? d.correctCount : 0,
    totalQuestions: typeof d.totalQuestions === 'number' ? d.totalQuestions : 0,
    weakConcepts: Array.isArray(d.weakConcepts) ? d.weakConcepts.map(String) : [],
    answers: Array.isArray(d.answers) ? d.answers : [],
    completedAtMs: toMillis(d.completedAt),
  };
}

function sanitizeAnalysisPayload(uid: string, payload: AnalysisPayload) {
  const safeConcepts = payload.concepts.slice(0, 12).map((c, idx) => {
    const safeEvidence = payload.hasPastExams
      ? (c.evidence || []).slice(0, 30).map((e) => ({
          fileName: String(e.fileName || '확인 필요').slice(0, 200),
          questionNumber: String(e.questionNumber || '확인 필요').slice(0, 80),
        }))
      : [];
    return {
      id: String(c.id || `c_${idx + 1}`).slice(0, 64),
      name: String(c.name || '').slice(0, 100),
      explanation: String(c.explanation || '').slice(0, 600),
      lecturePages: String(c.lecturePages || '확인 필요').slice(0, 80),
      examFrequency: safeEvidence.length,
      evidence: safeEvidence,
      importance: (
        c.importance === 'high' || c.importance === 'medium' || c.importance === 'low'
          ? c.importance
          : 'medium'
      ) as 'high' | 'medium' | 'low',
      lectureOrder: Number.isInteger(c.lectureOrder) ? c.lectureOrder : idx + 1,
    };
  });

  const safeQuestions = payload.questions.slice(0, 10).map((q, idx) => {
    const isMC = q.type === 'multiple_choice';
    const options = isMC ? (q.options || []).slice(0, 4).map((o) => String(o).slice(0, 300)) : [];
    const correctIndex =
      isMC && Number.isInteger(q.correctOptionIndex) && q.correctOptionIndex >= 0 && q.correctOptionIndex < options.length
        ? q.correctOptionIndex
        : isMC
          ? 0
          : -1;
    return {
      id: String(q.id || `q_${idx + 1}`).slice(0, 64),
      order: idx + 1,
      type: (isMC ? 'multiple_choice' : 'short_answer') as 'multiple_choice' | 'short_answer',
      conceptId: String(q.conceptId || safeConcepts[0]?.id || 'c_1').slice(0, 64),
      conceptName: String(q.conceptName || '').slice(0, 100),
      importance: (
        q.importance === 'high' || q.importance === 'medium' || q.importance === 'low'
          ? q.importance
          : 'medium'
      ) as 'high' | 'medium' | 'low',
      prompt: String(q.prompt || '').slice(0, 600),
      options,
      correctOptionIndex: correctIndex,
      modelAnswer: String(q.modelAnswer || '').slice(0, 500),
      explanation: String(q.explanation || '').slice(0, 700),
      referencePages: String(q.referencePages || '확인 필요').slice(0, 80),
    };
  });

  return {
    ownerId: uid,
    title: String(payload.title || '강의자료 분석').slice(0, 120),
    lectureFileName: String(payload.lectureFileName || 'lecture.pdf').slice(0, 200),
    examFileNames: (payload.examFileNames || []).slice(0, 3).map((n) => String(n).slice(0, 200)),
    hasPastExams: Boolean(payload.hasPastExams),
    createdAt: serverTimestamp(),
    concepts: safeConcepts,
    questions: safeQuestions,
  };
}

/** Save a completed analysis once to Firestore. */
export async function saveAnalysis(
  uid: string,
  payload: AnalysisPayload,
  fixedId?: string
): Promise<AnalysisRecord> {
  const analysisId = fixedId || createDocId('an');
  const docPath = `users/${uid}/analyses/${analysisId}`;
  const docData = sanitizeAnalysisPayload(uid, payload);
  try {
    await setDoc(doc(db, 'users', uid, 'analyses', analysisId), docData);
    return {
      id: analysisId,
      ownerId: uid,
      title: docData.title,
      lectureFileName: docData.lectureFileName,
      examFileNames: docData.examFileNames,
      hasPastExams: docData.hasPastExams,
      concepts: docData.concepts,
      questions: docData.questions,
      createdAtMs: Date.now(),
      isSample: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

/** Fetch recent analyses 10 at a time with cursor pagination. */
export async function listAnalysesPage(
  uid: string,
  cursor?: QueryDocumentSnapshot<DocumentData> | null
): Promise<{
  items: AnalysisRecord[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}> {
  const colPath = `users/${uid}/analyses`;
  try {
    const colRef = collection(db, 'users', uid, 'analyses');
    const q = cursor
      ? query(
          colRef,
          where('ownerId', '==', uid),
          orderBy('createdAt', 'desc'),
          orderBy(documentId(), 'desc'),
          startAfter(cursor),
          limit(10)
        )
      : query(
          colRef,
          where('ownerId', '==', uid),
          orderBy('createdAt', 'desc'),
          orderBy(documentId(), 'desc'),
          limit(10)
        );
    const snap = await getDocs(q);
    const items = snap.docs.map(mapAnalysisDoc);
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return {
      items,
      lastDoc,
      hasMore: snap.docs.length === 10,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

/** Fetch a single analysis document directly without invoking Gemini. */
export async function getAnalysisById(
  uid: string,
  analysisId: string
): Promise<AnalysisRecord | null> {
  const docPath = `users/${uid}/analyses/${analysisId}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'analyses', analysisId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      id: snap.id,
      ownerId: String(d.ownerId ?? ''),
      title: String(d.title ?? '분석 결과'),
      lectureFileName: String(d.lectureFileName ?? ''),
      examFileNames: Array.isArray(d.examFileNames) ? d.examFileNames.map(String) : [],
      hasPastExams: Boolean(d.hasPastExams),
      concepts: Array.isArray(d.concepts) ? d.concepts : [],
      questions: Array.isArray(d.questions) ? d.questions : [],
      createdAtMs: toMillis(d.createdAt),
      isSample: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

/** Save a completed quiz attempt once to Firestore. */
export async function saveAttempt(
  uid: string,
  analysisId: string,
  params: {
    mode: AttemptMode;
    score: number;
    correctCount: number;
    totalQuestions: number;
    weakConcepts: string[];
    answers: QuizAnswerRecord[];
  },
  fixedAttemptId?: string
): Promise<AttemptRecord> {
  const attemptId = fixedAttemptId || createDocId('at');
  const docPath = `users/${uid}/analyses/${analysisId}/attempts/${attemptId}`;
  const safeAnswers = params.answers.slice(0, 10).map((a) => ({
    questionId: String(a.questionId).slice(0, 64),
    conceptName: String(a.conceptName).slice(0, 100),
    type: a.type === 'short_answer' ? 'short_answer' : 'multiple_choice',
    selectedOptionIndex: Number.isInteger(a.selectedOptionIndex) ? a.selectedOptionIndex : -1,
    userAnswerText: String(a.userAnswerText ?? '').slice(0, 500),
    isCorrect: Boolean(a.isCorrect),
  }));
  const safeWeak = Array.from(
    new Set(params.weakConcepts.map((c) => String(c).slice(0, 100)))
  ).slice(0, 12);

  const docData = {
    ownerId: uid,
    analysisId,
    mode: params.mode,
    score: Math.max(0, Math.min(100, Math.round(params.score))),
    correctCount: Math.max(0, Math.min(10, Math.round(params.correctCount))),
    totalQuestions: Math.max(1, Math.min(10, Math.round(params.totalQuestions))),
    weakConcepts: safeWeak,
    answers: safeAnswers,
    completedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'analyses', analysisId, 'attempts', attemptId), docData);
    return {
      id: attemptId,
      ownerId: uid,
      analysisId,
      mode: docData.mode,
      score: docData.score,
      correctCount: docData.correctCount,
      totalQuestions: docData.totalQuestions,
      weakConcepts: docData.weakConcepts,
      answers: docData.answers as QuizAnswerRecord[],
      completedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

/** Load up to 10 most recent attempts for a specific analysis. */
export async function listAttemptsForAnalysis(
  uid: string,
  analysisId: string
): Promise<AttemptRecord[]> {
  const colPath = `users/${uid}/analyses/${analysisId}/attempts`;
  try {
    const colRef = collection(db, 'users', uid, 'analyses', analysisId, 'attempts');
    const q = query(
      colRef,
      where('ownerId', '==', uid),
      orderBy('completedAt', 'desc'),
      orderBy(documentId(), 'desc'),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs.map(mapAttemptDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

/** Delete an analysis document along with all child attempt documents. */
export async function deleteAnalysisWithAttempts(
  uid: string,
  analysisId: string
): Promise<void> {
  const parentPath = `users/${uid}/analyses/${analysisId}`;
  try {
    const attemptsRef = collection(db, 'users', uid, 'analyses', analysisId, 'attempts');
    while (true) {
      const snap = await getDocs(
        query(attemptsRef, where('ownerId', '==', uid), limit(100))
      );
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      if (snap.size < 100) break;
    }

    const finalBatch = writeBatch(db);
    finalBatch.delete(doc(db, 'users', uid, 'analyses', analysisId));
    await finalBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, parentPath);
  }
}
