import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Klippio ErrorBoundary caught:', error, errorInfo);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          displayDetail = `Database error (${parsed.operationType ?? 'unknown'}): ${parsed.error}`;
        }
      } catch {
        // Keep original message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-m3-shell px-6 py-12">
          <div className="max-w-md w-full bg-m3-sheet rounded-[28px] shadow-xl p-8">
            <h1 className="font-editorial text-2xl font-medium text-m3-on-surface mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-m3-on-surface-variant leading-relaxed mb-6">
              Klippio encountered an unexpected issue while syncing. Your saved logs remain safe.
            </p>
            <div className="text-xs font-mono text-m3-on-surface-variant bg-m3-surface-low rounded-2xl p-3.5 mb-6 break-words">
              {displayDetail}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium rounded-full bg-m3-primary text-m3-on-primary hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              Reload app
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
