import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { BrandMark } from './ui';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level React Error Boundary ensuring unexpected runtime failures display
 * an accessible recovery state instead of a blank screen.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('TripSplit ErrorBoundary caught error:', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.href = '/';
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          className="min-h-screen topo-bg flex items-center justify-center p-4"
        >
          <div className="max-w-md w-full rounded-3xl border border-sandstone bg-white p-7 shadow-elevated space-y-4">
            <div className="flex items-center gap-2.5">
              <BrandMark size={32} />
              <span className="font-display text-lg font-semibold text-ink">TripSplit</span>
            </div>
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-rose-900">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" aria-hidden="true" />
              <div>
                <h1 className="font-display text-base font-semibold">Something went wrong</h1>
                <p className="text-xs mt-1 text-rose-800/90 break-words">{this.state.message}</p>
              </div>
            </div>
            <p className="text-xs text-slatewarm leading-relaxed">
              Your trip data is safely stored in PostgreSQL. Reload to restore your workspace.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-terra-600 px-4 py-2 text-sm font-medium text-white hover:bg-terra-700 transition-colors"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Reload Page
              </button>
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center justify-center rounded-xl border border-sandstone bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-linen transition-colors"
              >
                Back to Home
              </button>
            </div>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
