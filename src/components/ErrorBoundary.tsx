import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('CRAVEBAKE ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && parsed.error && parsed.operationType) {
          friendly = `Database ${parsed.operationType} on "${parsed.path}" failed: ${parsed.error}`;
        }
      } catch {
        // non-JSON message
      }

      return (
        <div className="min-h-screen bg-[#FFF8EF] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#EADCCB] rounded-2xl p-8">
            <div className="flex items-center gap-3 text-[#DC2626] mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-xl font-semibold text-[#513729]">Something went wrong</h2>
            </div>
            <p className="text-sm text-[#513729]/80 leading-relaxed mb-6 break-words">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#513729] text-white text-sm font-medium hover:bg-[#3f2a1f] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload CRAVEBAKE
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
