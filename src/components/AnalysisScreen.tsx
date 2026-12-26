import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, ArrowRight, RotateCcw } from 'lucide-react';
import {
  IMPORTANCE_LABEL,
  IMPORTANCE_RANK,
  type AnalysisRecord,
  type ImportanceLevel,
} from '../types';

type SortMode = 'importance' | 'lecture';

interface AnalysisScreenProps {
  analysis: AnalysisRecord;
  saveError: string;
  isSaving: boolean;
  onRetrySave: () => void;
  onStartQuiz: () => void;
  onBackHome: () => void;
}

function getImportanceStyle(level: ImportanceLevel): string {
  switch (level) {
    case 'high':
      return 'text-[#142A52] font-semibold';
    case 'medium':
      return 'text-slate-700 font-medium';
    case 'low':
      return 'text-slate-500 font-medium';
  }
}

function formatDate(ms: number): string {
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(ms));
}

export function AnalysisScreen({
  analysis,
  saveError,
  isSaving,
  onRetrySave,
  onStartQuiz,
  onBackHome,
}: AnalysisScreenProps) {
  const [sortMode, setSortMode] = useState<SortMode>('importance');

  const sortedConcepts = useMemo(() => {
    const copy = [...analysis.concepts];
    if (sortMode === 'lecture') {
      return copy.sort((a, b) => a.lectureOrder - b.lectureOrder);
    }
    return copy.sort((a, b) => {
      if (analysis.hasPastExams && b.examFrequency !== a.examFrequency) {
        return b.examFrequency - a.examFrequency;
      }
      const rankDiff = IMPORTANCE_RANK[a.importance] - IMPORTANCE_RANK[b.importance];
      if (rankDiff !== 0) return rankDiff;
      return a.lectureOrder - b.lectureOrder;
    });
  }, [analysis.concepts, analysis.hasPastExams, sortMode]);

  const chartData = useMemo(() => {
    return [...analysis.concepts]
      .sort((a, b) => b.examFrequency - a.examFrequency)
      .map((c) => ({
        name: c.name.length > 14 ? `${c.name.slice(0, 14)}…` : c.name,
        fullName: c.name,
        frequency: c.examFrequency,
      }));
  }, [analysis.concepts]);

  const totalEvidenceCount = useMemo(
    () => analysis.concepts.reduce((sum, c) => sum + c.evidence.length, 0),
    [analysis.concepts]
  );

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      {/* Sample indicator or save error */}
      {analysis.isSample && (
        <div className="mb-5 inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#F4F7FB] border border-[#142A52]/25 text-xs font-semibold text-[#142A52]">
          <span>샘플 데이터</span>
          <span className="font-normal text-slate-600">
            · 기록은 저장되지 않습니다
          </span>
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

      {/* Header summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-slate-200">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
            <span>{formatDate(analysis.createdAtMs)}</span>
            <span aria-hidden="true">·</span>
            <span>핵심 개념 {analysis.concepts.length}개</span>
            <span aria-hidden="true">·</span>
            <span>
              {analysis.hasPastExams
                ? `기출 ${analysis.examFileNames.length}개 (근거 ${totalEvidenceCount}건)`
                : '강의자료 기준 중요도'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight mb-2">
            {analysis.title}
          </h1>
          <p className="text-xs text-slate-500 break-all">
            강의자료: {analysis.lectureFileName}
            {analysis.hasPastExams && analysis.examFileNames.length > 0 && (
              <> · 기출: {analysis.examFileNames.join(', ')}</>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onBackHome}
            className="h-11 px-4 text-sm font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            새 자료 올리기
          </button>
          <button
            type="button"
            onClick={onStartQuiz}
            className="h-11 px-5 inline-flex items-center gap-2 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>우선순위 퀴즈 풀기</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Exam frequency bar chart (shown ONLY when past exams exist) */}
      {analysis.hasPastExams && (
        <section aria-labelledby="freq-chart-heading" className="py-8 border-b border-slate-200">
          <div className="flex items-baseline justify-between mb-4">
            <h2 id="freq-chart-heading" className="text-base font-semibold text-slate-900">
              기출 출제 횟수 비교
            </h2>
            <span className="text-xs text-slate-500">단위: 회</span>
          </div>
          <div className="w-full h-72 sm:h-80 bg-[#F7F9FC] border border-slate-200 rounded-xl p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#475569' }}
                  stroke="#CBD5E1"
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={132}
                  tick={{ fontSize: 12, fill: '#1E293B' }}
                  stroke="#CBD5E1"
                />
                <Tooltip
                  formatter={(value) => [`${String(value ?? 0)}회`, '출제 횟수']}
                  labelFormatter={(_label, payload) => {
                    const first = payload?.[0]?.payload as { fullName?: string } | undefined;
                    return first?.fullName || '';
                  }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="frequency" fill="#142A52" radius={[0, 4, 4, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Concepts list header & sort controls */}
      <section className="pt-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              핵심 개념 정리 ({sortedConcepts.length})
            </h2>
            {!analysis.hasPastExams && (
              <p className="text-xs text-slate-500 mt-1">
                기출문제 없이 분석되어 강의자료 기준 중요도로 정렬됩니다.
              </p>
            )}
          </div>

          <div
            role="group"
            aria-label="개념 정렬 기준"
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          >
            <button
              type="button"
              onClick={() => setSortMode('importance')}
              aria-pressed={sortMode === 'importance'}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                sortMode === 'importance'
                  ? 'bg-white text-[#142A52] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              중요도순
            </button>
            <button
              type="button"
              onClick={() => setSortMode('lecture')}
              aria-pressed={sortMode === 'lecture'}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                sortMode === 'lecture'
                  ? 'bg-white text-[#142A52] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              강의순
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {sortedConcepts.map((concept, idx) => (
            <article
              key={concept.id}
              className="border border-slate-200 rounded-xl p-5 bg-white flex flex-col justify-between"
            >
              <div>
                <div className="flex items-baseline justify-between gap-3 mb-2">
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className={getImportanceStyle(concept.importance)}>
                      중요도 {IMPORTANCE_LABEL[concept.importance]}
                    </span>
                    {analysis.hasPastExams && (
                      <>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-700">
                          출제 {concept.examFrequency}회
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <h3 className="text-base font-bold text-slate-900 leading-snug mb-2.5">
                  {concept.name}
                </h3>

                <p className="text-sm text-slate-700 leading-relaxed mb-4">
                  {concept.explanation}
                </p>
              </div>

              <div className="pt-3.5 border-t border-slate-100 space-y-2 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-500 shrink-0">강의자료 쪽수</span>
                  <span className="font-mono tabular-nums text-slate-800 text-right">
                    {concept.lecturePages || '확인 필요'}
                  </span>
                </div>

                {analysis.hasPastExams && (
                  <div>
                    <p className="text-slate-500 mb-1">근거 기출 문항 ({concept.evidence.length}건)</p>
                    {concept.evidence.length > 0 ? (
                      <ul className="space-y-1 text-slate-700">
                        {concept.evidence.map((ev, evIdx) => (
                          <li
                            key={`${concept.id}-ev-${evIdx}`}
                            className="flex items-baseline justify-between gap-2"
                          >
                            <span className="truncate">{ev.fileName}</span>
                            <span className="font-mono tabular-nums shrink-0 text-slate-900">
                              {ev.questionNumber}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-slate-400">해당 기출 근거 없음</p>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="mt-10 pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-slate-600">
            중요도가 높은 개념부터 객관식 7문제, 단답형 3문제로 구성된 퀴즈를 풀어보세요.
          </p>
          <button
            type="button"
            onClick={onStartQuiz}
            className="h-12 px-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>퀴즈 10문제 시작</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </main>
  );
}
