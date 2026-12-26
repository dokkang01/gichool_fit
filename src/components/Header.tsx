import { LogOut } from 'lucide-react';
import type { AppRoute } from '../types';

interface HeaderProps {
  activeView: AppRoute['view'];
  onNavigateHome: () => void;
  onNavigateHistory: () => void;
  onOpenSample: () => void;
  onSignOut: () => void;
  isBusy?: boolean;
}

export function Header({
  activeView,
  onNavigateHome,
  onNavigateHistory,
  onOpenSample,
  onSignOut,
  isBusy = false,
}: HeaderProps) {
  const isHome = activeView === 'home';
  const isHistory = activeView === 'history';

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={onNavigateHome}
          disabled={isBusy}
          className="text-xl font-bold tracking-tight text-[#142A52] hover:text-[#1E3A6E] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          기출핏
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav aria-label="주요 메뉴" className="flex items-center gap-4 sm:gap-7 text-sm font-medium">
          <button
            type="button"
            onClick={onNavigateHome}
            disabled={isBusy}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 disabled:opacity-60 ${
              isHome
                ? 'border-[#142A52] text-[#142A52] font-semibold'
                : 'border-transparent text-slate-600 hover:text-[#142A52]'
            }`}
          >
            새 분석
          </button>
          <button
            type="button"
            onClick={onNavigateHistory}
            disabled={isBusy}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 disabled:opacity-60 ${
              isHistory
                ? 'border-[#142A52] text-[#142A52] font-semibold'
                : 'border-transparent text-slate-600 hover:text-[#142A52]'
            }`}
          >
            내 기록
          </button>
          <button
            type="button"
            onClick={onOpenSample}
            disabled={isBusy}
            className="hidden sm:inline-flex py-1 border-b-2 border-transparent text-slate-600 hover:text-[#142A52] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            샘플 체험
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onSignOut}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:text-[#142A52] border border-slate-300 hover:border-[#142A52]/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>로그아웃</span>
          </button>
        </div>
      </div>
    </header>
  );
}
