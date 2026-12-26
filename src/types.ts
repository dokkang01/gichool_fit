export type ImportanceLevel = 'high' | 'medium' | 'low';

export type QuestionType = 'multiple_choice' | 'short_answer';

export type AttemptMode = 'full' | 'wrong_only';

export interface EvidenceRef {
  fileName: string;
  questionNumber: string;
}

export interface ConceptItem {
  id: string;
  name: string;
  explanation: string;
  lecturePages: string;
  examFrequency: number;
  evidence: EvidenceRef[];
  importance: ImportanceLevel;
  lectureOrder: number;
}

export interface QuizQuestion {
  id: string;
  order: number;
  type: QuestionType;
  conceptId: string;
  conceptName: string;
  importance: ImportanceLevel;
  prompt: string;
  options: string[];
  correctOptionIndex: number; // 0-3 for multiple_choice, -1 for short_answer
  modelAnswer: string;
  explanation: string;
  referencePages: string;
}

export interface AnalysisPayload {
  title: string;
  lectureFileName: string;
  examFileNames: string[];
  hasPastExams: boolean;
  concepts: ConceptItem[];
  questions: QuizQuestion[];
}

export interface AnalysisRecord extends AnalysisPayload {
  id: string;
  ownerId: string;
  createdAtMs: number;
  isSample?: boolean;
}

export interface QuizAnswerRecord {
  questionId: string;
  conceptName: string;
  type: QuestionType;
  selectedOptionIndex: number; // -1 for short_answer
  userAnswerText: string;
  isCorrect: boolean;
}

export interface AttemptRecord {
  id: string;
  ownerId: string;
  analysisId: string;
  mode: AttemptMode;
  score: number;
  correctCount: number;
  totalQuestions: number;
  weakConcepts: string[];
  answers: QuizAnswerRecord[];
  completedAtMs: number;
}

export type AppRoute =
  | { view: 'login' }
  | { view: 'home' }
  | { view: 'analysis'; analysisId?: string; isSample?: boolean }
  | { view: 'quiz'; analysisId?: string; mode: AttemptMode; isSample?: boolean }
  | { view: 'result'; analysisId?: string; isSample?: boolean }
  | { view: 'history' };

export const IMPORTANCE_LABEL: Record<ImportanceLevel, string> = {
  high: '상',
  medium: '중',
  low: '하',
};

export const IMPORTANCE_RANK: Record<ImportanceLevel, number> = {
  high: 0,
  medium: 1,
  low: 2,
};
