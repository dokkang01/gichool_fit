import { useMemo } from 'react';
import { AlertCircle, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type {
  AnalysisRecord,
  AttemptMode,
  QuizAnswerRecord,
  QuizQuestion,
} from '../types';

interface ResultScreenProps {
  analysis: AnalysisRecord;
  questions: QuizQuestion[];
  answers: QuizAnswerRecord[];
  mode: AttemptMode;
  saveError: string;
  isSaving: boolean;
  onRetrySave: () => void;
  onRetryWrongOnly: (wrongQuestions: QuizQuestion[]) => void;
  onRetryFull: () => void;
  onBackAnalysis: () => void;
  onNavigateHistory: () => void;
}

export function ResultScreen({
  analysis,
  questions,
  answers,
  mode,
  saveError,
  isSaving,
  onRetrySave,
  onRetryWrongOnly,
  onRetryFull,
  onBackAnalysis,
  onNavigateHistory,
}: ResultScreenProps) {
  const questionById = useMemo(
    () => new Map(questions.map((q) => [q.id, q])),
    [questions]
  );

  const correctCount = answers.filter((a) => a.isCorrect).length;
  const totalCount = answers.length || 1;
  const score = Math.round((correctCount / totalCount) * 100);

  const wrongItems = useMemo(() => {
    return answers
      .filter((a) => !a.isCorrect)
      .map((a) => ({ answer: a, question: questionById.get(a.questionId) }))
      .filter((item): item is { answer: QuizAnswerRecord; question: QuizQuestion } =>
        Boolean(item.question)
      );
  }, [answers, questionById]);

  const weakConcepts = useMemo(() => {
    const counts = new Map<string, number>();
    wrongItems.forEach(({ answer }) => {
      counts.set(answer.conceptName, (counts.get(answer.conceptName) ?? 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [wrongItems]);

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {analysis.isSample && (
        <div className="mb-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#F4F7FB] border border-[#142A52]/25 text-xs font-semibold text-[#142A52]">
          <span>샘플 데이터</span>
          <span className="font-normal text-slate-600">· 풀이 기록은 저장되지 않습니다</span>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{saveError}</span>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onRetrySave}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#142A52] bg-white border border-[#142A52]/30 hover:bg-[#F4F7FB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSaving ? '저장 중...' : '다시 저장'}</span>
          </button>
        </div>
      )}

      {/* Score summary */}
      <section className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-white mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <p className="text-xs text-slate-500 mb-2">
              {mode === 'wrong_only' ? '오답 풀이 결과' : '전체 풀이 결과'} · {analysis.title}
            </p>
            <div className="flex items-baseline gap-3">
              <span className="text-5xl font-bold font-mono tabular-nums text-[#142A52]">
                {score}점
              </span>
              <span className="text-base text-slate-600 tabular-nums">
                ({correctCount} / {totalCount} 정답)
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {wrongItems.length > 0 && (
              <button
                type="button"
                onClick={() => onRetryWrongOnly(wrongItems.map((w) => w.question))}
                className="h-11 px-5 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                틀린 문제만 다시 풀기 ({wrongItems.length})
              </button>
            )}
            <button
              type="button"
              onClick={onRetryFull}
              className="h-11 px-4 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              전체 다시 풀기
            </button>
          </div>
        </div>

        {/* Weak concepts */}
        <div className="mt-6 pt-6 border-t border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900 mb-2.5">취약 개념</h2>
          {weakConcepts.length > 0 ? (
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-slate-700">
              {weakConcepts.map(([name, cnt]) => (
                <span key={name} className="inline-flex items-center gap-1.5">
                  <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" aria-hidden="true" />
                  <span>{name}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    ({cnt}문항 오답)
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-sm text-emerald-700 inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>모든 문제를 맞혔습니다.</span>
            </p>
          )}
        </div>
      </section>

      {/* Wrong-answer notebook */}
      <section className="mb-10">
        <h2 className="text-lg font-bold text-slate-900 mb-4">
          오답노트 ({wrongItems.length})
        </h2>

        {wrongItems.length === 0 ? (
          <div className="border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600 bg-[#F7F9FC]">
            이번 회차에서 틀린 문제가 없습니다. 내 기록에서 점수 추이를 확인하거나 새 자료를 분석해 보세요.
          </div>
        ) : (
          <div className="space-y-4">
            {wrongItems.map(({ answer, question }, idx) => (
              <article
                key={question.id}
                className="border border-slate-200 rounded-xl p-5 sm:p-6 bg-white"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                  <span className="font-mono tabular-nums">오답 {idx + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{question.conceptName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{question.type === 'multiple_choice' ? '객관식' : '단답형'}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 leading-snug mb-4">
                  {question.prompt}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm mb-4">
                  <div className="p-3 rounded-lg bg-red-50/70 border border-red-200/70">
                    <p className="text-xs font-medium text-red-800 mb-1">내가 선택한 답</p>
                    <p className="text-slate-900">{answer.userAnswerText || '(미입력)'}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F4F7FB] border border-[#142A52]/20">
                    <p className="text-xs font-medium text-[#142A52] mb-1">모범 답안</p>
                    <p className="text-slate-900 font-medium">{question.modelAnswer}</p>
                  </div>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed mb-1.5">
                  {question.explanation}
                </p>
                <p className="text-xs text-slate-500 font-mono tabular-nums">
                  관련 쪽수: {question.referencePages || '확인 필요'}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onBackAnalysis}
          className="h-11 px-4 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          분석 결과로 돌아가기
        </button>
        <button
          type="button"
          onClick={onNavigateHistory}
          className="h-11 px-4 text-sm font-medium text-[#142A52] hover:bg-[#F4F7FB] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          내 기록 보기
        </button>
      </div>
    </main>
  );
}
