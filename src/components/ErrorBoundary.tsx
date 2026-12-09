import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Непередбачена помилка інтерфейсу.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let friendlyText = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as { error?: string };
        if (parsed.error) {
          friendlyText = parsed.error.includes('Missing or insufficient permissions')
            ? 'Недостатньо прав доступу для цієї дії. Переконайтеся, що ви увійшли під правильним акаунтом.'
            : parsed.error;
        }
      } catch {
        // Keep raw errorMessage
      }

      return (
        <div className="min-h-screen bg-[#FBF8F1] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2D9C8] rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-[#B91C1C]/10 text-[#B91C1C] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#1E2433] mb-2">
              Сталася помилка
            </h1>
            <p className="text-sm text-[#5B6478] mb-6 leading-relaxed">
              {friendlyText}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#223A6E] text-white text-sm font-semibold rounded-lg hover:bg-[#1A2D57] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Оновити сторінку
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
