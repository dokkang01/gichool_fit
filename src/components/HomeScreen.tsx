import { useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  FileText,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import type { AnalysisPayload } from '../types';

const MAX_TOTAL_BYTES = 10 * 1024 * 1024;
const MAX_EXAM_FILES = 3;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isPdfFile(file: File): boolean {
  const nameOk = file.name.toLowerCase().endsWith('.pdf');
  const mimeOk = file.type === 'application/pdf' || file.type === '';
  return nameOk && mimeOk;
}

interface HomeScreenProps {
  onAnalysisComplete: (payload: AnalysisPayload) => Promise<void>;
  onOpenSample: () => void;
  analyzing: boolean;
  setAnalyzing: (v: boolean) => void;
}

export function HomeScreen({
  onAnalysisComplete,
  onOpenSample,
  analyzing,
  setAnalyzing,
}: HomeScreenProps) {
  const [lectureFile, setLectureFile] = useState<File | null>(null);
  const [examFiles, setExamFiles] = useState<File[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [draggingLecture, setDraggingLecture] = useState(false);
  const [draggingExams, setDraggingExams] = useState(false);

  const lectureInputRef = useRef<HTMLInputElement>(null);
  const examInputRef = useRef<HTMLInputElement>(null);

  const totalBytes =
    (lectureFile?.size ?? 0) + examFiles.reduce((acc, f) => acc + f.size, 0);
  const usageRatio = Math.min(100, Math.round((totalBytes / MAX_TOTAL_BYTES) * 100));

  const validateAndSetLecture = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg('');
    setIsRateLimited(false);
    if (!isPdfFile(file)) {
      setErrorMsg('강의자료는 PDF 파일(.pdf)만 업로드할 수 있습니다.');
      return;
    }
    const nextTotal = file.size + examFiles.reduce((s, f) => s + f.size, 0);
    if (nextTotal > MAX_TOTAL_BYTES) {
      setErrorMsg('전체 파일 용량 합계가 10MB를 초과했습니다. 더 작은 PDF를 선택해 주세요.');
      return;
    }
    setLectureFile(file);
  };

  const validateAndAddExams = (fileList: FileList | File[]) => {
    setErrorMsg('');
    setIsRateLimited(false);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const remainingSlots = MAX_EXAM_FILES - examFiles.length;
    if (remainingSlots <= 0) {
      setErrorMsg('기출문제 PDF는 최대 3개까지 업로드할 수 있습니다.');
      return;
    }

    const toAdd: File[] = [];
    let runningTotal = totalBytes;

    for (const file of incoming) {
      if (toAdd.length >= remainingSlots) {
        setErrorMsg('기출문제 PDF는 최대 3개까지만 추가됩니다.');
        break;
      }
      if (!isPdfFile(file)) {
        setErrorMsg('기출문제는 PDF 파일(.pdf)만 업로드할 수 있습니다.');
        return;
      }
      const duplicate = examFiles.some(
        (existing) => existing.name === file.name && existing.size === file.size
      );
      if (duplicate) continue;

      if (runningTotal + file.size > MAX_TOTAL_BYTES) {
        setErrorMsg('전체 파일 용량 합계가 10MB를 초과했습니다. 기출 파일을 줄여 주세요.');
        return;
      }
      runningTotal += file.size;
      toAdd.push(file);
    }

    if (toAdd.length > 0) {
      setExamFiles((prev) => [...prev, ...toAdd]);
    }
  };

  const handleLectureDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingLecture(false);
    if (analyzing) return;
    validateAndSetLecture(e.dataTransfer.files[0]);
  };

  const handleExamDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingExams(false);
    if (analyzing) return;
    validateAndAddExams(e.dataTransfer.files);
  };

  const handleStartAnalysis = async () => {
    if (analyzing) return;
    setErrorMsg('');
    setIsRateLimited(false);

    if (!lectureFile) {
      setErrorMsg('강의자료 PDF 1개를 먼저 업로드해 주세요.');
      return;
    }
    if (totalBytes > MAX_TOTAL_BYTES) {
      setErrorMsg('전체 파일 용량 합계는 10MB 이하여야 합니다.');
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      setErrorMsg('로그인이 필요합니다. 다시 로그인해 주세요.');
      return;
    }

    setAnalyzing(true);
    try {
      const idToken = await user.getIdToken();
      const formData = new FormData();
      formData.append('lecture', lectureFile);
      examFiles.forEach((file) => {
        formData.append('exams', file);
      });

      let response: Response;
      try {
        response = await fetch('/api/analyze', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
          },
          body: formData,
        });
      } catch {
        setErrorMsg('네트워크 오류가 발생했습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.');
        return;
      }

      let body: { code?: string; message?: string } & Partial<AnalysisPayload> = {};
      try {
        body = (await response.json()) as typeof body;
      } catch {
        setErrorMsg('서버 응답을 해석하지 못했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      }

      if (!response.ok) {
        if (response.status === 429 || body.code === 'RATE_LIMIT') {
          setIsRateLimited(true);
          setErrorMsg(
            body.message ||
              'Gemini 무료 사용량 한도를 초과했습니다. 잠시 후 다시 시도하거나 샘플로 체험해 보세요.'
          );
          return;
        }
        setErrorMsg(body.message || '분석 중 오류가 발생했습니다. 다시 시도해 주세요.');
        return;
      }

      if (
        !body.title ||
        !Array.isArray(body.concepts) ||
        body.concepts.length < 8 ||
        !Array.isArray(body.questions) ||
        body.questions.length !== 10
      ) {
        setErrorMsg('잘못된 AI 응답을 받았습니다. 다시 시도해 주세요.');
        return;
      }

      await onAnalysisComplete({
        title: body.title,
        lectureFileName: body.lectureFileName || lectureFile.name,
        examFileNames: body.examFileNames || examFiles.map((f) => f.name),
        hasPastExams: Boolean(body.hasPastExams),
        concepts: body.concepts,
        questions: body.questions,
      });
    } catch {
      setErrorMsg('분석 요청을 처리하는 중 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="mb-10">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-2.5">
          시험 자료 업로드
        </h1>
        <p className="text-[15px] text-slate-600 leading-relaxed">
          강의자료 PDF 1개와 기출문제 PDF(선택, 최대 3개)를 올려 주세요. PDF 원본은 분석이 끝나면 즉시 삭제됩니다.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Lecture PDF (Required, 1 file) */}
        <section className="flex flex-col">
          <div className="flex items-baseline justify-between mb-2.5">
            <h2 className="text-sm font-semibold text-slate-900">강의자료 PDF</h2>
            <span className="text-xs text-[#142A52] font-medium">필수 · 1개</span>
          </div>

          <input
            ref={lectureInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="sr-only"
            disabled={analyzing}
            onChange={(e) => {
              validateAndSetLecture(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!analyzing) setDraggingLecture(true);
            }}
            onDragLeave={() => setDraggingLecture(false)}
            onDrop={handleLectureDrop}
            className={`flex-1 min-h-[210px] rounded-xl border border-dashed p-6 flex flex-col justify-center items-center text-center transition-colors ${
              draggingLecture
                ? 'border-[#142A52] bg-[#F4F7FB]'
                : lectureFile
                  ? 'border-slate-300 bg-[#F7F9FC]'
                  : 'border-slate-300 bg-white hover:border-[#142A52]/60'
            }`}
          >
            {lectureFile ? (
              <div className="w-full text-left">
                <div className="flex items-start justify-between gap-3 p-3.5 bg-white border border-slate-200 rounded-lg">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText className="w-5 h-5 text-[#142A52] shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {lectureFile.name}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                        {formatBytes(lectureFile.size)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="강의자료 파일 제거"
                    disabled={analyzing}
                    onClick={() => setLectureFile(null)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => lectureInputRef.current?.click()}
                  className="mt-3 text-xs font-medium text-[#142A52] hover:underline cursor-pointer disabled:opacity-50"
                >
                  다른 파일로 교체
                </button>
              </div>
            ) : (
              <>
                <Upload className="w-6 h-6 text-[#142A52] mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-900 mb-1">
                  강의자료 PDF를 놓거나 선택하세요
                </p>
                <p className="text-xs text-slate-500 mb-4">
                  슬라이드·교재 요약 PDF 1개
                </p>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => lectureInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-medium text-[#142A52] border border-[#142A52]/30 hover:bg-[#F4F7FB] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  파일 선택
                </button>
              </>
            )}
          </div>
        </section>

        {/* Past Exam PDFs (Optional, max 3 files) */}
        <section className="flex flex-col">
          <div className="flex items-baseline justify-between mb-2.5">
            <h2 className="text-sm font-semibold text-slate-900">기출문제 PDF</h2>
            <span className="text-xs text-slate-500">선택 · 최대 3개</span>
          </div>

          <input
            ref={examInputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="sr-only"
            disabled={analyzing || examFiles.length >= MAX_EXAM_FILES}
            onChange={(e) => {
              if (e.target.files) validateAndAddExams(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!analyzing && examFiles.length < MAX_EXAM_FILES) setDraggingExams(true);
            }}
            onDragLeave={() => setDraggingExams(false)}
            onDrop={handleExamDrop}
            className={`flex-1 min-h-[210px] rounded-xl border border-dashed p-6 flex flex-col justify-center transition-colors ${
              draggingExams
                ? 'border-[#142A52] bg-[#F4F7FB]'
                : examFiles.length > 0
                  ? 'border-slate-300 bg-[#F7F9FC]'
                  : 'border-slate-300 bg-white hover:border-[#142A52]/60'
            }`}
          >
            {examFiles.length > 0 ? (
              <div className="space-y-2.5">
                {examFiles.map((file, idx) => (
                  <div
                    key={`${file.name}-${file.size}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {file.name}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatBytes(file.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`${file.name} 제거`}
                      disabled={analyzing}
                      onClick={() =>
                        setExamFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded-md transition-colors cursor-pointer disabled:opacity-40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {examFiles.length < MAX_EXAM_FILES && (
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => examInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 mt-1 text-xs font-medium text-[#142A52] hover:underline cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>기출 PDF 추가 ({examFiles.length}/3)</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center text-center">
                <BookOpen className="w-6 h-6 text-slate-500 mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-900 mb-1">
                  기출문제를 추가하면 출제 빈도를 계산합니다
                </p>
                <p className="text-xs text-slate-500 mb-4">
                  없으면 강의자료 기준으로 중요도를 선정합니다
                </p>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => examInputRef.current?.click()}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  기출 파일 추가
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Total size progress */}
      <div className="mb-8">
        <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
          <span>전체 용량 (PDF 합계 최대 10MB)</span>
          <span className="font-mono tabular-nums font-medium">
            {formatBytes(totalBytes)} / 10.00 MB
          </span>
        </div>
        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#142A52] transition-all duration-200"
            style={{ width: `${usageRatio}%` }}
          />
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-700" aria-hidden="true" />
            <div className="flex-1">
              <p className="leading-relaxed">{errorMsg}</p>
              {isRateLimited && (
                <button
                  type="button"
                  onClick={onOpenSample}
                  className="mt-3 px-4 py-2 text-xs font-semibold text-[#142A52] bg-white border border-[#142A52]/30 hover:bg-[#F4F7FB] rounded-lg transition-colors cursor-pointer"
                >
                  샘플로 체험하기
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <button
          type="button"
          onClick={handleStartAnalysis}
          disabled={analyzing || !lectureFile}
          className="flex-1 sm:flex-none sm:min-w-[180px] h-12 px-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
        >
          {analyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>자료 분석 중...</span>
            </>
          ) : (
            <span>분석 시작</span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenSample}
          disabled={analyzing}
          className="flex-1 sm:flex-none h-12 px-6 inline-flex items-center justify-center text-sm font-medium text-[#142A52] border border-slate-300 hover:border-[#142A52]/50 hover:bg-[#F4F7FB] rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          샘플로 체험하기
        </button>
      </div>

      {analyzing && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 p-4 rounded-xl bg-[#F4F7FB] border border-[#142A52]/15 text-sm text-[#142A52]"
        >
          <p className="font-medium mb-1">강의자료와 기출문제를 한 번에 분석하고 있습니다.</p>
          <p className="text-xs text-slate-600">
            핵심 개념 8~12개와 우선순위 퀴즈 10문제를 생성하는 중입니다. 파일 크기에 따라 15~45초 정도 걸릴 수 있습니다.
          </p>
        </div>
      )}

      <hr className="my-12 border-slate-200" />

      <section aria-label="이용 안내" className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
        <div>
          <p className="font-semibold text-slate-900 mb-1.5">01. 출제 근거 기반 정리</p>
          <p className="text-slate-600 leading-relaxed text-[13px]">
            핵심 개념마다 강의자료 쪽수와 실제 기출 파일명·문항 번호를 연결해 보여줍니다.
          </p>
        </div>
        <div>
          <p className="font-semibold text-slate-900 mb-1.5">02. 중요도순 10문제</p>
          <p className="text-slate-600 leading-relaxed text-[13px]">
            객관식 7문제와 단답형 3문제를 중요도 순서대로 풀고 즉시 해설과 쪽수를 확인합니다.
          </p>
        </div>
        <div>
          <p className="font-semibold text-slate-900 mb-1.5">03. 오답 복습과 기록</p>
          <p className="text-slate-600 leading-relaxed text-[13px]">
            틀린 문제만 골라 다시 풀고, 시도별 점수 변화를 내 기록에서 비교할 수 있습니다.
          </p>
        </div>
      </section>
    </main>
  );
}
