import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || '화면을 표시하는 중 문제가 발생했습니다.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-slate-200 rounded-xl p-8 text-center">
            <h1 className="text-xl font-bold text-slate-900 mb-3">
              일시적인 오류가 발생했습니다
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              작업을 계속하려면 페이지를 새로 고침해 주세요.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#142A52] hover:bg-[#1E3A6E] rounded-lg transition-colors whitespace-nowrap"
            >
              새로 고침
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
