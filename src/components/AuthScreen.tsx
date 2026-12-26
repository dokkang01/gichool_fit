import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { auth } from '../lib/firebase';
import { getKoreanAuthError } from '../lib/authErrors';

type AuthMode = 'login' | 'signup' | 'reset';

interface AuthScreenProps {
  onAuthSuccess: () => void;
}

const HERO_IMAGE_URL = '/src/assets/images/study_hero_editorial_1798281182204.jpg';

export function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg('');
    setInfoMsg('');
    setPassword('');
    setPasswordConfirm('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('이메일을 입력해 주세요.');
      return;
    }

    setErrorMsg('');
    setInfoMsg('');

    if (mode === 'reset') {
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setInfoMsg('비밀번호 재설정 메일을 보냈습니다. 메일함을 확인해 주세요.');
      } catch (err) {
        setErrorMsg(getKoreanAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('비밀번호를 입력해 주세요.');
      return;
    }

    if (mode === 'signup') {
      if (password.length < 6) {
        setErrorMsg('비밀번호는 6자 이상으로 입력해 주세요.');
        return;
      }
      if (password !== passwordConfirm) {
        setErrorMsg('비밀번호와 비밀번호 확인이 일치하지 않습니다.');
        return;
      }
      setSubmitting(true);
      try {
        await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        onAuthSuccess();
      } catch (err) {
        setErrorMsg(getKoreanAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      onAuthSuccess();
    } catch (err) {
      setErrorMsg(getKoreanAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <span className="text-xl font-bold tracking-tight text-[#142A52] whitespace-nowrap shrink-0">
            기출핏
          </span>
          <div className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                mode === 'login' ? 'text-[#142A52] font-semibold' : 'hover:text-[#142A52]'
              }`}
            >
              로그인
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              회원가입
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center py-10 sm:py-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left column: Intro + Auth Form */}
          <div className="lg:col-span-6 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto lg:mx-0">
              <p className="text-sm font-medium text-[#142A52] mb-3">
                대학생 시험 공부 도구
              </p>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.2] mb-4">
                기출에 자주 나온 개념부터, 바로 퀴즈로
              </h1>
              <p className="text-[15px] text-slate-600 leading-relaxed mb-8">
                강의자료와 기출문제 PDF를 올리면 출제 빈도순으로 핵심 개념을 정리하고 우선순위 10문제를 만들어 드립니다.
              </p>

              {/* Mode switcher */}
              <div
                role="tablist"
                aria-label="계정 메뉴"
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => switchMode('login')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-[#142A52] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  로그인
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'signup'
                      ? 'bg-white text-[#142A52] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  회원가입
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'reset'}
                  onClick={() => switchMode('reset')}
                  className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    mode === 'reset'
                      ? 'bg-white text-[#142A52] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  비밀번호 찾기
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    이메일
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@university.ac.kr"
                    disabled={submitting}
                    className="w-full h-11 px-3.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-[#142A52] transition-colors disabled:bg-slate-50"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      비밀번호
                    </label>
                    <input
                      id="auth-password"
                      name="password"
                      type="password"
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? '6자 이상 입력' : '비밀번호 입력'}
                      disabled={submitting}
                      className="w-full h-11 px-3.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-[#142A52] transition-colors disabled:bg-slate-50"
                    />
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-password-confirm"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      비밀번호 확인
                    </label>
                    <input
                      id="auth-password-confirm"
                      name="passwordConfirm"
                      type="password"
                      autoComplete="new-password"
                      required
                      value={passwordConfirm}
                      onChange={(e) => setPasswordConfirm(e.target.value)}
                      placeholder="비밀번호를 한 번 더 입력"
                      disabled={submitting}
                      className="w-full h-11 px-3.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:border-[#142A52] transition-colors disabled:bg-slate-50"
                    />
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#F4F7FB] border border-[#142A52]/20 text-sm text-[#142A52]"
                  >
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  {mode === 'login' && '로그인'}
                  {mode === 'signup' && '가입하고 시작하기'}
                  {mode === 'reset' && '재설정 메일 보내기'}
                </button>
              </form>

              <p className="mt-6 text-xs text-slate-500 leading-relaxed">
                올린 PDF 원본과 전체 본문은 어디에도 저장되지 않으며, 분석 결과와 퀴즈 기록만 본인 계정에 안전하게 보관됩니다.
              </p>
            </div>
          </div>

          {/* Right column: Editorial Study Visual */}
          <div className="lg:col-span-6 hidden lg:block">
            <div className="h-full min-h-[520px] rounded-xl overflow-hidden border border-slate-200 bg-[#F4F7FB] relative">
              {!imgFailed ? (
                <img
                  src={HERO_IMAGE_URL}
                  alt="아침 햇살 아래 정돈된 대학 강의노트와 남색 전공 서적"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col justify-end p-10 bg-gradient-to-br from-[#F4F7FB] to-[#E2EAF5]">
                  <p className="text-lg font-semibold text-[#142A52] mb-2">기출핏 학습 흐름</p>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    강의자료 업로드 · 기출 빈도 우선순위 · 퀴즈 10문제 · 오답노트 복습
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1933]/85 via-[#0B1933]/40 to-transparent p-8 text-white">
                <p className="text-lg font-semibold leading-snug mb-1.5">
                  시험 직전, 나올 것부터 확실하게
                </p>
                <p className="text-sm text-slate-200">
                  핵심 개념 8~12개 정리 · 근거 문항 확인 · 객관식 7 + 단답형 3 퀴즈
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 py-5 px-4 sm:px-6 text-center text-xs text-slate-500">
        기출핏 · 대학생 시험 대비 개념 분석 및 우선순위 퀴즈 도구
      </footer>
    </div>
  );
}
