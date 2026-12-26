import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import {
  IMPORTANCE_LABEL,
  type AttemptMode,
  type QuizAnswerRecord,
  type QuizQuestion,
} from '../types';

interface QuizScreenProps {
  title: string;
  questions: QuizQuestion[];
  mode: AttemptMode;
  isSample?: boolean;
  onComplete: (answers: QuizAnswerRecord[]) => void;
  onCancel: () => void;
}

export function QuizScreen({
  title,
  questions,
  mode,
  isSample = false,
  onComplete,
  onCancel,
}: QuizScreenProps) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<QuizAnswerRecord[]>([]);

  // Per-question interaction state
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [shortInput, setShortInput] = useState('');
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [selfGraded, setSelfGraded] = useState<boolean | null>(null);

  const current = questions[index];
  const isLast = index === questions.length - 1;
  const isMC = current?.type === 'multiple_choice';
  const isAnswered = isMC ? selectedOption !== null : selfGraded !== null;

  const progressPct = Math.round(((index + (isAnswered ? 1 : 0)) / questions.length) * 100);

  const handleSelectOption = useCallback(
    (optIdx: number) => {
      if (!current || current.type !== 'multiple_choice' || selectedOption !== null) return;
      setSelectedOption(optIdx);
    },
    [current, selectedOption]
  );

  const handleNext = useCallback(() => {
    if (!current || !isAnswered) return;

    const record: QuizAnswerRecord = isMC
      ? {
          questionId: current.id,
          conceptName: current.conceptName,
          type: 'multiple_choice',
          selectedOptionIndex: selectedOption ?? -1,
          userAnswerText: current.options[selectedOption ?? -1] ?? '',
          isCorrect: selectedOption === current.correctOptionIndex,
        }
      : {
          questionId: current.id,
          conceptName: current.conceptName,
          type: 'short_answer',
          selectedOptionIndex: -1,
          userAnswerText: shortInput.trim() || '(미입력)',
          isCorrect: Boolean(selfGraded),
        };

    const nextAnswers = [...answers, record];
    if (isLast) {
      onComplete(nextAnswers);
      return;
    }

    setAnswers(nextAnswers);
    setIndex((prev) => prev + 1);
    setSelectedOption(null);
    setShortInput('');
    setShowModelAnswer(false);
    setSelfGraded(null);
  }, [answers, current, isAnswered, isLast, isMC, onComplete, selectedOption, selfGraded, shortInput]);

  // Keyboard shortcuts: 1-4 for MC options, Enter for next question after grading
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inTextInput = target?.tagName === 'TEXTAREA' || target?.tagName === 'INPUT';

      if (isMC && selectedOption === null && !inTextInput) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          e.preventDefault();
          handleSelectOption(Number(e.key) - 1);
          return;
        }
      }

      if (e.key === 'Enter' && isAnswered && !inTextInput) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handleSelectOption, isAnswered, isMC, selectedOption]);

  if (!current) return null;

  const isCurrentCorrect = isMC
    ? selectedOption === current.correctOptionIndex
    : Boolean(selfGraded);

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Top context row */}
      <div className="flex items-center justify-between gap-4 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            {isSample && (
              <>
                <span className="font-semibold text-[#142A52]">샘플 데이터</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span>{mode === 'wrong_only' ? '오답 다시 풀기' : '전체 풀이'}</span>
            <span aria-hidden="true">·</span>
            <span>{isMC ? '객관식' : '단답형'}</span>
          </div>
          <p className="text-sm font-medium text-slate-800 truncate">{title}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
        >
          나가기
        </button>
      </div>

      {/* Progress bar */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
          <span className="font-mono tabular-nums font-medium text-[#142A52]">
            문제 {index + 1} / {questions.length}
          </span>
          <span className="tabular-nums">{progressPct}%</span>
        </div>
        <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#142A52] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <article className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-white">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-3">
          <span>관련 개념: {current.conceptName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-[#142A52]">
            중요도 {IMPORTANCE_LABEL[current.importance]}
          </span>
        </div>

        <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug mb-6">
          {current.prompt}
        </h1>

        {isMC ? (
          <div className="space-y-3" role="radiogroup" aria-label="객관식 보기">
            {current.options.map((opt, optIdx) => {
              const isSelected = selectedOption === optIdx;
              const isCorrectOption = optIdx === current.correctOptionIndex;

              let btnClass =
                'border-slate-200 bg-white text-slate-800 hover:border-[#142A52]/60 hover:bg-[#F7F9FC]';
              if (selectedOption !== null) {
                if (isCorrectOption) {
                  btnClass = 'border-emerald-600 bg-emerald-50 text-emerald-950 font-medium';
                } else if (isSelected && !isCorrectOption) {
                  btnClass = 'border-red-500 bg-red-50 text-red-950';
                } else {
                  btnClass = 'border-slate-200 bg-slate-50 text-slate-500';
                }
              }

              return (
                <button
                  key={`${current.id}-opt-${optIdx}`}
                  type="button"
                  disabled={selectedOption !== null}
                  onClick={() => handleSelectOption(optIdx)}
                  className={`w-full min-h-[48px] text-left px-4 py-3 rounded-lg border flex items-start gap-3 transition-colors cursor-pointer disabled:cursor-default ${btnClass}`}
                >
                  <span className="font-mono text-xs font-semibold tabular-nums mt-0.5 shrink-0">
                    {optIdx + 1}
                  </span>
                  <span className="text-sm leading-relaxed flex-1">{opt}</span>
                  {selectedOption !== null && isCorrectOption && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  {selectedOption !== null && isSelected && !isCorrectOption && (
                    <XCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                </button>
              );
            })}
            {selectedOption === null && (
              <p className="text-xs text-slate-400 pt-1">
                키보드 숫자 1~4 키로도 선택할 수 있습니다.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label htmlFor="short-answer-input" className="block text-xs font-medium text-slate-600 mb-1.5">
                내 답안 작성 (선택)
              </label>
              <textarea
                id="short-answer-input"
                rows={3}
                value={shortInput}
                disabled={showModelAnswer}
                onChange={(e) => setShortInput(e.target.value)}
                placeholder="핵심 키워드나 문장을 간단히 적어 본 뒤 모범 답안을 확인하세요."
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-[#142A52] disabled:bg-slate-50"
              />
            </div>

            {!showModelAnswer ? (
              <button
                type="button"
                onClick={() => setShowModelAnswer(true)}
                className="h-11 px-5 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors cursor-pointer"
              >
                모범 답안 확인
              </button>
            ) : (
              <div className="p-4 rounded-lg bg-[#F7F9FC] border border-slate-200 space-y-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">모범 답안</p>
                  <p className="text-sm font-semibold text-[#142A52] leading-relaxed">
                    {current.modelAnswer}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">스스로 채점하기</p>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSelfGraded(true)}
                      aria-pressed={selfGraded === true}
                      className={`flex-1 h-11 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        selfGraded === true
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-emerald-600'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>맞음</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelfGraded(false)}
                      aria-pressed={selfGraded === false}
                      className={`flex-1 h-11 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        selfGraded === false
                          ? 'bg-red-600 border-red-600 text-white'
                          : 'bg-white border-slate-300 text-slate-700 hover:border-red-600'
                      }`}
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>틀림</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Immediate feedback & explanation */}
        {(isMC ? selectedOption !== null : showModelAnswer) && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 pt-6 border-t border-slate-200 space-y-2.5"
          >
            {isMC && (
              <p
                className={`text-sm font-semibold flex items-center gap-1.5 ${
                  isCurrentCorrect ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {isCurrentCorrect ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>정답입니다.</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      오답입니다. 정답은 {current.correctOptionIndex + 1}번입니다.
                    </span>
                  </>
                )}
              </p>
            )}

            <p className="text-sm text-slate-700 leading-relaxed">
              {current.explanation}
            </p>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              관련 쪽수: {current.referencePages || '확인 필요'}
            </p>
          </div>
        )}

        {isAnswered && (
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={handleNext}
              className="h-11 px-5 inline-flex items-center gap-2 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors cursor-pointer"
            >
              <span>{isLast ? '결과 보기' : '다음 문제'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </article>
    </main>
  );
}
