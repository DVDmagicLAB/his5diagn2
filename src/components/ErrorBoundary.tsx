/* © 2026 Автор освітнього проєкту «Історичний хронотоп» (dvdaydenko@gmail.com). Усі права захищено. */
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
        <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0E1116] flex items-center justify-center p-6 transition-colors">
          <div className="max-w-lg w-full bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#F3F4F6] mb-2">
              Сталася помилка
            </h1>
            <p className="text-sm text-[#475569] dark:text-[#9CA3AF] mb-6 leading-relaxed">
              {friendlyText}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116] text-sm font-semibold rounded-lg hover:bg-[#3730A3] dark:hover:bg-[#F0B94E] transition-colors cursor-pointer"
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
