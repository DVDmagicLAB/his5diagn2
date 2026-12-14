import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudCheck,
  Download,
  FileWarning,
  Info,
  Printer,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { SubmissionBackupPayload } from '../data/backupJson';
import { LICENSE_INFO } from '../data/licenseInfo';
import {
  countAnsweredQuestions,
  formatDuration,
  formatScoreUa,
  getUnansweredQuestionNumbers,
  normalizeRoman,
  OPTION_LETTERS,
  type GradedResult,
  type StudentAnswers,
  type VariantData,
} from '../data/variants';
import {
  ChronologyDragQuestion,
  MatchingDragQuestion,
} from './InteractiveQuestions';

export type ExamFontSize = 'sm' | 'md' | 'lg';

interface TestWorkspaceProps {
  variant: VariantData;
  studentName: string;
  studentClass: string;
  answers: StudentAnswers;
  onChangeAnswers: (next: StudentAnswers) => void;
  remainingSeconds: number;
  elapsedSeconds: number;
  attemptNumber: number;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
  q1to6OptionOrder: number[][];
  examFontSize: ExamFontSize;
  onChangeExamFontSize: (size: ExamFontSize) => void;
  isSignedIn: boolean;
  isSubmitted: boolean;
  isSavingCloud: boolean;
  savedToCloud: boolean;
  cloudError: string | null;
  gradedResult: GradedResult | null;
  teacherScoreQ12?: number;
  teacherComment?: string;
  submissionStatus?: 'pending_q12' | 'graded';
  onConfirmSubmit: () => void;
  onRetryCloudSubmit: () => void;
  onDownloadBackupJson: (source: SubmissionBackupPayload['source']) => void;
  onPasteBlocked: () => void;
}

const FONT_SIZE_OPTIONS: { value: ExamFontSize; label: string; aria: string }[] = [
  { value: 'sm', label: 'А-', aria: 'Зменшений шрифт бланка' },
  { value: 'md', label: 'А', aria: 'Стандартний шрифт бланка' },
  { value: 'lg', label: 'А+', aria: 'Збільшений шрифт бланка' },
];

export function TestWorkspace({
  variant,
  studentName,
  studentClass,
  answers,
  onChangeAnswers,
  remainingSeconds,
  elapsedSeconds,
  attemptNumber,
  tabSwitchCount,
  awaySeconds,
  pasteAttemptCount,
  q1to6OptionOrder,
  examFontSize,
  onChangeExamFontSize,
  isSignedIn,
  isSubmitted,
  isSavingCloud,
  savedToCloud,
  cloudError,
  gradedResult,
  teacherScoreQ12,
  teacherComment,
  submissionStatus,
  onConfirmSubmit,
  onRetryCloudSubmit,
  onDownloadBackupJson,
  onPasteBlocked,
}: TestWorkspaceProps) {
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [q11LimitWarning, setQ11LimitWarning] = useState(false);

  const antiCopyClass = !isSubmitted ? 'select-none' : '';
  const handlePreventCopy = (e: React.ClipboardEvent) => {
    if (!isSubmitted) e.preventDefault();
  };
  const handlePreventContext = (e: React.MouseEvent) => {
    if (!isSubmitted) e.preventDefault();
  };

  const unansweredNums = getUnansweredQuestionNumbers(answers);
  const answeredCount = countAnsweredQuestions(answers);
  const isLowTime = !isSubmitted && remainingSeconds <= 5 * 60;

  const confirmTier: 'empty' | 'partial' | 'complete' =
    answeredCount === 0
      ? 'empty'
      : unansweredNums.length > 0
        ? 'partial'
        : 'complete';

  const scrollToQuestion = (num: number) => {
    const el = document.getElementById(`question-block-${num}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleToggleQ11 = (idx: number) => {
    if (isSubmitted) return;
    const exists = answers.q11.includes(idx);
    if (exists) {
      setQ11LimitWarning(false);
      onChangeAnswers({
        ...answers,
        q11: answers.q11.filter((x) => x !== idx),
      });
    } else {
      if (answers.q11.length >= 3) {
        setQ11LimitWarning(true);
        return;
      }
      setQ11LimitWarning(false);
      onChangeAnswers({
        ...answers,
        q11: [...answers.q11, idx].sort((a, b) => a - b),
      });
    }
  };

  const isPrintDisabled = isSignedIn && (savedToCloud || isSavingCloud);
  const showLocalIntegrityBlock = isSubmitted && (!isSignedIn || Boolean(cloudError));
  const hasIntegrityFlags = tabSwitchCount > 0 || pasteAttemptCount > 0;

  const getFeedback = (qNum: number) =>
    gradedResult?.feedback.find((f) => f.questionNum === qNum);

  const renderFeedbackBox = (qNum: number) => {
    const fb = getFeedback(qNum);
    if (!isSubmitted || !fb) return null;

    let displayMessage = fb.message;
    if (qNum >= 1 && qNum <= 6 && fb.status === 'err') {
      const q = variant.level1[qNum - 1];
      const order = q1to6OptionOrder[qNum - 1] ?? [0, 1, 2, 3];
      const visualCorrectIdx = order.indexOf(q.correct);
      const visualLetter = OPTION_LETTERS[visualCorrectIdx >= 0 ? visualCorrectIdx : q.correct];
      displayMessage = `Неправильно. Правильна відповідь: ${visualLetter}) ${q.options[q.correct]} (0 б.)`;
    }

    const styles =
      fb.status === 'ok'
        ? 'bg-[#15803D]/[0.08] dark:bg-emerald-500/15 border-[#15803D]/30 dark:border-emerald-500/35 text-[#14532D] dark:text-emerald-200'
        : fb.status === 'partial'
          ? 'bg-[#B45309]/[0.09] dark:bg-amber-500/15 border-[#B45309]/30 dark:border-amber-500/35 text-[#78350F] dark:text-amber-200'
          : 'bg-[#DC2626]/[0.08] dark:bg-red-500/15 border-[#DC2626]/30 dark:border-red-500/35 text-[#7F1D1D] dark:text-red-200';

    return (
      <div
        className={`mt-3.5 px-3.5 py-2.5 rounded-lg border text-sm flex items-start gap-2.5 ${styles}`}
      >
        {fb.status === 'ok' ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
        ) : fb.status === 'partial' ? (
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
        ) : (
          <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
        )}
        <span className="leading-snug">{displayMessage}</span>
      </div>
    );
  };

  const q12WordCount = answers.q12
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return (
    <div>
      {/* Compact Sticky Exam Bar (strict 40-min timer without pause + А-/А/А+ text size switcher) */}
      <div className="sticky top-0 z-20 bg-[#F6F7FB]/95 dark:bg-[#0E1116]/95 backdrop-blur-sm border-b border-[#E2E8F0] dark:border-[#2B3440] no-print">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2 text-xs sm:text-sm text-[#0F172A] dark:text-[#F3F4F6]">
            <span className="font-semibold truncate max-w-[140px] sm:max-w-xs">
              {studentName}
            </span>
            <span className="text-[#475569] dark:text-[#9CA3AF] hidden sm:inline">
              ({studentClass})
            </span>
            <span className="text-[#CBD5E1] dark:text-[#374151]" aria-hidden="true">·</span>
            <span className="font-semibold text-[#4338CA] dark:text-[#E0A83B] whitespace-nowrap shrink-0">
              {variant.name}
            </span>
            <span className="text-[#CBD5E1] dark:text-[#374151] hidden md:inline" aria-hidden="true">·</span>
            <span className="text-[#475569] dark:text-[#9CA3AF] hidden md:inline font-mono-tabular whitespace-nowrap shrink-0">
              Відповідей: {answeredCount}/12
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            {/* Font size switcher А- / А / А+ */}
            <div
              role="group"
              aria-label="Розмір тексту бланка"
              className="inline-flex items-center p-0.5 rounded-lg bg-[#E2E8F0]/70 dark:bg-[#1C232D] border border-[#CBD5E1]/70 dark:border-[#2B3440]"
            >
              {FONT_SIZE_OPTIONS.map((opt) => {
                const active = examFontSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-label={opt.aria}
                    aria-pressed={active}
                    onClick={() => onChangeExamFontSize(opt.value)}
                    className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#E0A83B] text-[#4338CA] dark:text-[#0E1116] shadow-xs'
                        : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {!isSubmitted ? (
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 font-mono-tabular text-sm font-bold whitespace-nowrap ${
                  isLowTime
                    ? 'text-[#DC2626] dark:text-red-400'
                    : 'text-[#4338CA] dark:text-[#E0A83B]'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatDuration(remainingSeconds)}</span>
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#15803D] dark:text-emerald-400 whitespace-nowrap">
                Роботу завершено
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        className="exam-sheet max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8"
        data-font-size={examFontSize}
      >
        {/* Print Header (monochrome PDF header with integrity block when submitted without cloud auth) */}
        <div className="hidden print-only border-b border-black pb-3 mb-4 space-y-2">
          <h1 className="font-display text-xl font-bold">
            Діагностувальна робота № 2: Історичний час і простір (5 клас НУШ)
          </h1>
          <p className="text-sm">
            Учень / Учениця: <strong>{studentName}</strong> ({studentClass}) ·{' '}
            <strong>{variant.name}</strong>
            {isSubmitted && (
              <>
                {' '}· Спроба № {attemptNumber} · Час виконання: {formatDuration(elapsedSeconds)}
              </>
            )}
          </p>
          {isSubmitted && gradedResult && (
            <p className="text-sm font-semibold">
              Автоматичний результат (завд. 1–11): {formatScoreUa(gradedResult.autoScore)} із 9 б.
              {submissionStatus === 'graded' && typeof teacherScoreQ12 === 'number'
                ? ` · Завдання № 12: ${formatScoreUa(teacherScoreQ12)} / 3 б. · Разом: ${formatScoreUa(gradedResult.autoScore + teacherScoreQ12)} / 12 б.`
                : ' · Завдання № 12 (до 3 б.): очікує перевірки вчителя.'}
            </p>
          )}
          {teacherComment && (
            <p className="text-xs">
              <strong>Коментар учителя:</strong> {teacherComment}
            </p>
          )}
          {showLocalIntegrityBlock && (
            <div className="border border-black rounded p-2.5 text-xs space-y-1">
              <p className="font-bold">
                Контроль академічної доброчесності (
                {isSignedIn
                  ? 'резервний PDF через збій хмарного журналу'
                  : 'роботу виконано без авторизації Google'}
                ):
              </p>
              <p className="font-mono-tabular">
                Виходи з вкладки: <strong>{tabSwitchCount}</strong> · Час поза вкладкою:{' '}
                <strong>{formatDuration(awaySeconds)}</strong> · Спроби вставки у № 12:{' '}
                <strong>{pasteAttemptCount}</strong>
              </p>
            </div>
          )}
        </div>

        {/* Results Banner (when submitted) — NO "Нова спроба" and NO "Скопіювати звіт" buttons */}
        {isSubmitted && gradedResult && (
          <section className="bg-[#4338CA] text-white dark:bg-[#161B22] dark:border dark:border-[#E0A83B]/40 dark:text-[#F3F4F6] rounded-xl p-6 sm:p-8 space-y-5 no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs text-white/80 dark:text-[#9CA3AF] tracking-wide">
                  {studentName} ({studentClass}) · {variant.name} · Спроба № {attemptNumber} · Час виконання: {formatDuration(elapsedSeconds)}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight dark:text-[#E0A83B]">
                  {submissionStatus === 'graded' && typeof teacherScoreQ12 === 'number'
                    ? `Підсумкова оцінка: ${formatScoreUa(gradedResult.autoScore + teacherScoreQ12)} із 12 балів`
                    : `Автоматичний результат (завд. 1–11): ${formatScoreUa(gradedResult.autoScore)} із 9 балів`}
                </h2>
                <p className="text-sm text-white/85 dark:text-[#D1D5DB]">
                  {submissionStatus === 'graded' && typeof teacherScoreQ12 === 'number'
                    ? `Завдання 1–11: ${formatScoreUa(gradedResult.autoScore)} / 9 б. · Завдання № 12 (оцінка вчителя): ${formatScoreUa(teacherScoreQ12)} / 3 б.`
                    : 'До 3 додаткових балів виставляє вчитель після перевірки розгорнутої відповіді № 12 (максимум 12 балів).'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={() => onDownloadBackupJson('local_result')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border border-white/30 dark:border-[#2B3440] bg-white/10 dark:bg-[#1C232D] text-white dark:text-[#F3F4F6] hover:bg-white/20 dark:hover:bg-[#2B3440] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    Завантажити копію (JSON)
                  </button>
                )}

                <button
                  type="button"
                  disabled={isPrintDisabled}
                  title={
                    isPrintDisabled
                      ? 'Роботу вже надіслано в хмарний журнал — збереження PDF вимкнено'
                      : 'Роздрукувати або зберегти роботу у PDF'
                  }
                  onClick={() => {
                    if (!isPrintDisabled) window.print();
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                    isPrintDisabled
                      ? 'bg-white/10 dark:bg-[#1C232D]/50 text-white/45 dark:text-[#6B7280] border-white/15 dark:border-[#2B3440] cursor-not-allowed'
                      : 'bg-white dark:bg-[#E0A83B] text-[#4338CA] dark:text-[#0E1116] border-white dark:border-[#E0A83B] hover:bg-[#EEF2FF] dark:hover:bg-[#C9942A] cursor-pointer'
                  }`}
                >
                  <Printer className="w-4 h-4" />
                  Друк / Зберегти PDF
                </button>
              </div>
            </div>

            {/* Cloud Submission Recovery Panel (shown when cloud save failed) */}
            {cloudError && (
              <div className="bg-amber-950/35 dark:bg-amber-500/10 border border-amber-300/45 dark:border-amber-500/40 rounded-lg p-4 space-y-3 no-print">
                <div className="flex items-start gap-2.5 text-sm text-amber-100 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300 dark:text-amber-400" />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Не вдалося автоматично зберегти роботу у хмарний журнал
                    </p>
                    <p className="text-xs text-amber-100/90 dark:text-amber-200/85 leading-relaxed">
                      {cloudError} Завантаж резервну копію (JSON) і передай її вчителю або спробуй повторити надсилання.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onDownloadBackupJson('cloud_error_fallback')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-white text-[#0F172A] hover:bg-amber-50 dark:bg-[#E0A83B] dark:text-[#0E1116] dark:hover:bg-[#C9942A] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" />
                    Завантажити резервну копію (JSON)
                  </button>
                  <button
                    type="button"
                    disabled={isSavingCloud}
                    onClick={onRetryCloudSubmit}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg border border-white/35 dark:border-[#2B3440] bg-white/10 dark:bg-[#1C232D] text-white dark:text-[#F3F4F6] hover:bg-white/20 dark:hover:bg-[#2B3440] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className={`w-4 h-4 ${isSavingCloud ? 'animate-spin' : ''}`} />
                    Спробувати здати ще раз
                  </button>
                </div>
              </div>
            )}

            {showLocalIntegrityBlock && (
              <div className="bg-white/10 dark:bg-[#1C232D] border border-white/20 dark:border-[#2B3440] rounded-lg p-4 space-y-2 no-print">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {hasIntegrityFlags ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-300 dark:text-amber-400 shrink-0" />
                      <span className="text-amber-100 dark:text-amber-300">
                        Контроль академічної доброчесності (локальний режим)
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 text-emerald-300 dark:text-emerald-400 shrink-0" />
                      <span className="text-emerald-100 dark:text-emerald-300">
                        Контроль академічної доброчесності (локальний режим)
                      </span>
                    </>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                  <div className="bg-white/10 dark:bg-[#161B22] rounded-md px-3 py-2">
                    <p className="text-white/75 dark:text-[#9CA3AF]">Виходи з вкладки</p>
                    <p className="font-mono-tabular text-sm font-bold text-white dark:text-[#F3F4F6] mt-0.5">
                      {tabSwitchCount}
                    </p>
                  </div>
                  <div className="bg-white/10 dark:bg-[#161B22] rounded-md px-3 py-2">
                    <p className="text-white/75 dark:text-[#9CA3AF]">Час поза вкладкою</p>
                    <p className="font-mono-tabular text-sm font-bold text-white dark:text-[#F3F4F6] mt-0.5">
                      {formatDuration(awaySeconds)}
                    </p>
                  </div>
                  <div className="bg-white/10 dark:bg-[#161B22] rounded-md px-3 py-2">
                    <p className="text-white/75 dark:text-[#9CA3AF]">Спроби вставки у № 12</p>
                    <p className="font-mono-tabular text-sm font-bold text-white dark:text-[#F3F4F6] mt-0.5">
                      {pasteAttemptCount}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {teacherComment && (
              <div className="bg-white/10 dark:bg-[#1C232D] border border-white/20 dark:border-[#2B3440] rounded-lg p-3.5 text-sm">
                <span className="font-semibold">Коментар учителя:</span> {teacherComment}
              </div>
            )}

            <div className="pt-3 border-t border-white/15 dark:border-[#2B3440] flex flex-wrap items-center gap-3 text-xs text-white/85 dark:text-[#9CA3AF] no-print">
              {isSavingCloud ? (
                <span>Збереження результату у хмарний журнал...</span>
              ) : savedToCloud ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-200 dark:text-emerald-400 font-medium">
                  <CloudCheck className="w-4 h-4" />
                  Роботу збережено у хмарному журналі класу для перевірки вчителем (кнопка PDF неактивна).
                </span>
              ) : cloudError ? (
                <span className="inline-flex items-center gap-1.5 text-amber-200 dark:text-amber-300">
                  <Info className="w-4 h-4" />
                  Після збою хмарного збереження також відкрито збереження PDF та експорт JSON.
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  Роботу виконано без входу в Google — збережи результат у PDF (з показниками доброчесності) або резервний JSON і надішли вчителю.
                </span>
              )}
            </div>
          </section>
        )}

        {/* Question Navigator Strip */}
        {!isSubmitted && (
          <nav
            aria-label="Навігація по завданнях"
            className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 no-print"
          >
            <span className="text-xs font-semibold text-[#475569] dark:text-[#9CA3AF]">
              Перехід до завдання:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => {
                const isMissing = unansweredNums.includes(num);
                return (
                  <button
                    key={num}
                    type="button"
                    onClick={() => scrollToQuestion(num)}
                    className={`w-9 h-9 rounded-lg font-mono-tabular text-xs font-semibold border transition-colors cursor-pointer ${
                      isMissing
                        ? 'bg-[#F8FAFC] dark:bg-[#1C232D] border-[#E2E8F0] dark:border-[#2B3440] text-[#475569] dark:text-[#9CA3AF] hover:border-[#4338CA] dark:hover:border-[#E0A83B] hover:text-[#4338CA] dark:hover:text-[#E0A83B]'
                        : 'bg-[#4338CA] dark:bg-[#E0A83B] border-[#4338CA] dark:border-[#E0A83B] text-white dark:text-[#0E1116]'
                    }`}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* LEVEL I (Q1 - Q6) */}
        <section className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E2E8F0] dark:border-[#2B3440] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display exam-title-text font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              І рівень · Початковий
            </h2>
            <span className="text-xs font-medium text-[#475569] dark:text-[#9CA3AF] font-mono-tabular">
              Завдання 1–6 · по 0,5 б. · максимум 3 б.
            </span>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#2B3440]">
            {variant.level1.map((q, idx) => {
              const qNum = idx + 1;
              const selected = answers.q1to6[idx];
              const optionOrder = q1to6OptionOrder[idx] ?? [0, 1, 2, 3];

              return (
                <div
                  key={q.id}
                  id={`question-block-${qNum}`}
                  onCopy={handlePreventCopy}
                  onContextMenu={handlePreventContext}
                  className={`py-5 first:pt-1 last:pb-1 scroll-mt-20 print-break-avoid ${antiCopyClass}`}
                >
                  <p className="exam-prompt-text font-semibold text-[#0F172A] dark:text-[#F3F4F6] mb-3.5">
                    {q.text}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {optionOrder.map((origIdx, visualIdx) => {
                      const opt = q.options[origIdx];
                      const isChosen = selected === origIdx;
                      const showRight = isSubmitted && origIdx === q.correct;
                      const showWrong = isSubmitted && isChosen && origIdx !== q.correct;

                      let optClass =
                        'bg-[#F8FAFC] dark:bg-[#1C232D]/70 border-[#E2E8F0] dark:border-[#2B3440] text-[#0F172A] dark:text-[#F3F4F6] hover:border-[#4338CA]/55 dark:hover:border-[#E0A83B]/55 hover:bg-[#EEF2FF]/60 dark:hover:bg-[#1C232D]';
                      if (showRight) {
                        optClass =
                          'bg-[#15803D]/10 dark:bg-emerald-500/15 border-[#15803D] dark:border-emerald-500 text-[#14532D] dark:text-emerald-200';
                      } else if (showWrong) {
                        optClass =
                          'bg-[#DC2626]/10 dark:bg-red-500/15 border-[#DC2626] dark:border-red-500 text-[#7F1D1D] dark:text-red-200';
                      } else if (isChosen) {
                        optClass =
                          'bg-[#4338CA]/[0.08] dark:bg-[#E0A83B]/15 border-[#4338CA] dark:border-[#E0A83B] text-[#0F172A] dark:text-[#F3F4F6]';
                      }

                      return (
                        <label
                          key={origIdx}
                          className={`flex items-center gap-3 px-4 py-3 rounded-lg border exam-option-text transition-colors ${
                            isSubmitted ? 'cursor-default' : 'cursor-pointer'
                          } ${optClass}`}
                        >
                          <input
                            type="radio"
                            name={`l1_${idx}`}
                            checked={isChosen}
                            disabled={isSubmitted}
                            onChange={() => {
                              const next = [...answers.q1to6] as StudentAnswers['q1to6'];
                              next[idx] = origIdx;
                              onChangeAnswers({ ...answers, q1to6: next });
                            }}
                            className="w-4 h-4 accent-[#4338CA] dark:accent-[#E0A83B] shrink-0"
                          />
                          <span>
                            <strong className="font-semibold mr-1">
                              {OPTION_LETTERS[visualIdx]})
                            </strong>
                            {opt}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {renderFeedbackBox(qNum)}
                </div>
              );
            })}
          </div>
        </section>

        {/* LEVEL II (Q7 - Q9) */}
        <section className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E2E8F0] dark:border-[#2B3440] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display exam-title-text font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              ІІ рівень · Середній
            </h2>
            <span className="text-xs font-medium text-[#475569] dark:text-[#9CA3AF] font-mono-tabular">
              Завдання 7–9 · по 1 б. · максимум 3 б.
            </span>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#2B3440]">
            {/* Q7: Roman numerals */}
            <div id="question-block-7" className="py-5 first:pt-1 scroll-mt-20 print-break-avoid">
              <p
                onCopy={handlePreventCopy}
                onContextMenu={handlePreventContext}
                className={`exam-prompt-text font-semibold text-[#0F172A] dark:text-[#F3F4F6] mb-4 ${antiCopyClass}`}
              >
                {variant.q7.prompt}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {variant.q7.items.map((item, i) => {
                  const val = answers.q7[i];
                  const normalized = normalizeRoman(val);
                  return (
                    <div key={item.label} className="space-y-1.5">
                      <label
                        htmlFor={`q7_${i}`}
                        onCopy={handlePreventCopy}
                        onContextMenu={handlePreventContext}
                        className={`block exam-option-text font-medium text-[#0F172A] dark:text-[#F3F4F6] ${antiCopyClass}`}
                      >
                        {item.label}
                      </label>
                      <div className="relative">
                        <input
                          id={`q7_${i}`}
                          type="text"
                          maxLength={20}
                          disabled={isSubmitted}
                          value={val}
                          onChange={(e) => {
                            const next: [string, string] = [...answers.q7];
                            next[i] = e.target.value;
                            onChangeAnswers({ ...answers, q7: next });
                          }}
                          placeholder="Римські цифри (напр. XII)"
                          className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B] focus:bg-white dark:focus:bg-[#161B22] disabled:opacity-75"
                        />
                        {val.trim() && !isSubmitted && (
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#475569] dark:text-[#9CA3AF]">
                            {normalized ? `→ ${normalized} ст.` : 'Лише I, V, X'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {renderFeedbackBox(7)}
            </div>

            {/* Q8: Drag-and-Drop Chronology */}
            <div
              id="question-block-8"
              onCopy={handlePreventCopy}
              onContextMenu={handlePreventContext}
              className={`py-6 scroll-mt-20 print-break-avoid ${antiCopyClass}`}
            >
              <p className="exam-prompt-text font-semibold text-[#0F172A] dark:text-[#F3F4F6] mb-3">
                {variant.q8.prompt}
              </p>
              <ChronologyDragQuestion
                items={variant.q8.items}
                order={answers.q8}
                interacted={answers.q8Interacted}
                disabled={isSubmitted}
                onChange={(nextOrder) =>
                  onChangeAnswers({
                    ...answers,
                    q8: nextOrder,
                    q8Interacted: true,
                  })
                }
              />
              {renderFeedbackBox(8)}
            </div>

            {/* Q9: Drag-and-Drop Matching */}
            <div
              id="question-block-9"
              onCopy={handlePreventCopy}
              onContextMenu={handlePreventContext}
              className={`py-6 last:pb-1 scroll-mt-20 print-break-avoid ${antiCopyClass}`}
            >
              <p className="exam-prompt-text font-semibold text-[#0F172A] dark:text-[#F3F4F6] mb-3">
                {variant.q9.prompt}
              </p>
              <MatchingDragQuestion
                terms={variant.q9.terms}
                defs={variant.q9.defs}
                assignments={answers.q9}
                disabled={isSubmitted}
                onChange={(nextAssignments) =>
                  onChangeAnswers({ ...answers, q9: nextAssignments })
                }
              />
              {renderFeedbackBox(9)}
            </div>
          </div>
        </section>

        {/* LEVEL III (Q10 - Q11) */}
        <section className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E2E8F0] dark:border-[#2B3440] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display exam-title-text font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              ІІІ рівень · Достатній
            </h2>
            <span className="text-xs font-medium text-[#475569] dark:text-[#9CA3AF] font-mono-tabular">
              Завдання 10–11 · по 1,5 б. · максимум 3 б.
            </span>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-[#2B3440]">
            {/* Q10: Chronological Math */}
            <div id="question-block-10" className="py-5 first:pt-1 scroll-mt-20 print-break-avoid">
              <p
                onCopy={handlePreventCopy}
                onContextMenu={handlePreventContext}
                className={`exam-prompt-text font-semibold text-[#0F172A] dark:text-[#F3F4F6] mb-4 ${antiCopyClass}`}
              >
                {variant.q10.prompt}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {variant.q10.tasks.map((task, i) => (
                  <div key={task.label} className="space-y-1.5">
                    <label
                      htmlFor={`q10_${i}`}
                      onCopy={handlePreventCopy}
                      onContextMenu={handlePreventContext}
                      className={`block exam-option-text font-medium text-[#0F172A] dark:text-[#F3F4F6] ${antiCopyClass}`}
                    >
                      {task.label}
                    </label>
                    <input
                      id={`q10_${i}`}
                      type="number"
                      inputMode="numeric"
                      disabled={isSubmitted}
                      value={answers.q10[i]}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => {
                        const next: [string, string] = [...answers.q10];
                        next[i] = e.target.value.slice(0, 20);
                        onChangeAnswers({ ...answers, q10: next });
                      }}
                      placeholder="Введи число років"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B] focus:bg-white dark:focus:bg-[#161B22] disabled:opacity-75"
                    />
                  </div>
                ))}
              </div>
              {renderFeedbackBox(10)}
            </div>

            {/* Q11: 3 of 5 checkboxes with live counter */}
            <div
              id="question-block-11"
              onCopy={handlePreventCopy}
              onContextMenu={handlePreventContext}
              className={`py-6 last:pb-1 scroll-mt-20 print-break-avoid ${antiCopyClass}`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
                <p className="exam-prompt-text font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                  {variant.q11.prompt}
                </p>
                <span
                  className={`text-xs font-mono-tabular font-semibold whitespace-nowrap ${
                    answers.q11.length === 3
                      ? 'text-[#15803D] dark:text-emerald-400'
                      : 'text-[#B45309] dark:text-[#E0A83B]'
                  }`}
                >
                  Обрано: {answers.q11.length} із 3
                </span>
              </div>

              {q11LimitWarning && !isSubmitted && (
                <p className="text-xs text-[#B45309] dark:text-amber-300 mb-3">
                  Можна обрати рівно 3 твердження. Щоб змінити вибір, спершу зніми позначку з одного з обраних варіантів.
                </p>
              )}

              <div className="space-y-2.5">
                {variant.q11.statements.map((st, i) => {
                  const checked = answers.q11.includes(i);
                  const isCorrectOpt = variant.q11.correctIndices.includes(i);
                  const showRight = isSubmitted && isCorrectOpt;
                  const showWrong = isSubmitted && checked && !isCorrectOpt;

                  let rowStyle =
                    'bg-[#F8FAFC] dark:bg-[#1C232D]/70 border-[#E2E8F0] dark:border-[#2B3440] text-[#0F172A] dark:text-[#F3F4F6] hover:border-[#4338CA]/55 dark:hover:border-[#E0A83B]/55';
                  if (showRight) {
                    rowStyle =
                      'bg-[#15803D]/10 dark:bg-emerald-500/15 border-[#15803D] dark:border-emerald-500 text-[#14532D] dark:text-emerald-200';
                  } else if (showWrong) {
                    rowStyle =
                      'bg-[#DC2626]/10 dark:bg-red-500/15 border-[#DC2626] dark:border-red-500 text-[#7F1D1D] dark:text-red-200';
                  } else if (checked) {
                    rowStyle =
                      'bg-[#4338CA]/[0.08] dark:bg-[#E0A83B]/15 border-[#4338CA] dark:border-[#E0A83B] text-[#0F172A] dark:text-[#F3F4F6]';
                  }

                  return (
                    <label
                      key={st}
                      className={`flex items-start gap-3 px-4 py-3 rounded-lg border exam-option-text transition-colors ${
                        isSubmitted ? 'cursor-default' : 'cursor-pointer'
                      } ${rowStyle}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isSubmitted}
                        onChange={() => handleToggleQ11(i)}
                        className="w-4 h-4 mt-1 accent-[#4338CA] dark:accent-[#E0A83B] shrink-0"
                      />
                      <span>{st}</span>
                    </label>
                  );
                })}
              </div>
              {renderFeedbackBox(11)}
            </div>
          </div>
        </section>

        {/* LEVEL IV (Q12) */}
        <section
          id="question-block-12"
          className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 sm:p-8 space-y-5 scroll-mt-20 print-break-avoid"
        >
          <div className="border-b border-[#E2E8F0] dark:border-[#2B3440] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display exam-title-text font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              IV рівень · Високий
            </h2>
            <span className="text-xs font-medium text-[#475569] dark:text-[#9CA3AF] font-mono-tabular">
              Завдання 12 · перевіряє вчитель · до 3 б.
            </span>
          </div>

          <div
            onCopy={handlePreventCopy}
            onContextMenu={handlePreventContext}
            className={`space-y-4 ${antiCopyClass}`}
          >
            <p className="exam-prompt-text font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
              {variant.q12.prompt}
            </p>

            {/* Transparent Criteria Guide for 5th-grader */}
            <div className="bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-4 space-y-2">
              <p className="text-xs font-semibold text-[#475569] dark:text-[#9CA3AF]">
                Що враховуватиме вчитель під час оцінювання (3 критерії по 1 балу):
              </p>
              <ol className="list-decimal list-inside space-y-1 exam-lead-text text-[#0F172A]/90 dark:text-[#E5E7EB]">
                {variant.q12.criteria.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ol>
            </div>
          </div>

          <div className="space-y-1.5">
            <textarea
              id="q12_text"
              rows={5}
              maxLength={3000}
              disabled={isSubmitted}
              value={answers.q12}
              onChange={(e) =>
                onChangeAnswers({ ...answers, q12: e.target.value })
              }
              onPaste={(e) => {
                if (!isSubmitted) {
                  e.preventDefault();
                  onPasteBlocked();
                }
              }}
              onDrop={(e) => {
                if (!isSubmitted) {
                  e.preventDefault();
                  onPasteBlocked();
                }
              }}
              placeholder="Напиши свою розгорнуту відповідь тут (3–4 речення)..."
              className="w-full px-4 py-3 exam-option-text bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B] focus:bg-white dark:focus:bg-[#161B22] disabled:opacity-80 resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569] dark:text-[#9CA3AF]">
              <span className="font-mono-tabular">
                Слів: {q12WordCount} · {answers.q12.length} / 3000 символів
              </span>
              {!isSubmitted && (
                <span>Вставка тексту вимкнена — пиши власними словами</span>
              )}
            </div>
          </div>

          {isSubmitted && (
            <div className="bg-[#EEF2FF]/75 dark:bg-[#E0A83B]/10 border border-[#4338CA]/25 dark:border-[#E0A83B]/35 rounded-lg p-4 text-sm text-[#0F172A] dark:text-[#F3F4F6] space-y-1.5">
              <p className="font-semibold text-[#3730A3] dark:text-[#E0A83B]">
                Завдання IV рівня (до 3 балів) оцінює вчитель.
              </p>
              <p className="text-sm text-[#1E293B] dark:text-[#E5E7EB] leading-relaxed">
                <span className="font-medium">Орієнтовна еталонна відповідь для самоперевірки:</span>{' '}
                {variant.q12.modelAnswer}
              </p>
            </div>
          )}
        </section>

        {/* Submit Action Box + Persistent JSON Backup Button */}
        {!isSubmitted && (
          <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 no-print">
            <div className="text-sm text-[#475569] dark:text-[#9CA3AF]">
              {unansweredNums.length === 0 ? (
                <span className="text-[#15803D] dark:text-emerald-400 font-semibold">
                  Усі 12 завдань заповнено. Можна здавати роботу.
                </span>
              ) : (
                <span>
                  Заповнено{' '}
                  <strong className="font-mono-tabular text-[#0F172A] dark:text-[#F3F4F6]">
                    {answeredCount} із 12
                  </strong>{' '}
                  завдань.
                </span>
              )}
            </div>

            <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <button
                type="button"
                onClick={() => onDownloadBackupJson('active_exam')}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#2B3440] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Резервна копія (JSON)
              </button>

              <button
                type="button"
                onClick={() => setConfirmModalOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#4338CA] hover:bg-[#3730A3] dark:bg-[#E0A83B] dark:hover:bg-[#C9942A] text-white dark:text-[#0E1116] text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                Завершити та здати роботу
              </button>
            </div>
          </div>
        )}

        {/* Print Footer with All Rights Reserved Notice */}
        <div className="hidden print-only border-t border-black pt-2 mt-6 text-[11px] text-black">
          {LICENSE_INFO.protocolNotice}
        </div>
      </div>

      {/* 3-Tier Submission Confirmation Modal */}
      {confirmModalOpen && !isSubmitted && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-submit-title"
          className="fixed inset-0 z-50 bg-[#0F172A]/55 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
        >
          <div className="max-w-md w-full bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 space-y-5 shadow-xl">
            <div className="flex items-start gap-3">
              {confirmTier === 'empty' ? (
                <div className="w-10 h-10 rounded-lg bg-[#DC2626]/10 dark:bg-red-500/15 text-[#DC2626] dark:text-red-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
              ) : confirmTier === 'partial' ? (
                <div className="w-10 h-10 rounded-lg bg-[#D97706]/10 dark:bg-amber-500/15 text-[#B45309] dark:text-[#E0A83B] flex items-center justify-center shrink-0">
                  <FileWarning className="w-5 h-5" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[#15803D]/10 dark:bg-emerald-500/15 text-[#15803D] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              )}

              <div className="space-y-1.5">
                <h3
                  id="confirm-submit-title"
                  className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F3F4F6]"
                >
                  {confirmTier === 'empty'
                    ? 'Увага: робота порожня! Усе одно здати?'
                    : confirmTier === 'partial'
                      ? 'Здати незавершену роботу?'
                      : 'Завершити та здати діагностувальну роботу?'}
                </h3>
                <p className="text-sm text-[#475569] dark:text-[#9CA3AF] leading-relaxed">
                  {confirmTier === 'empty'
                    ? 'Ти ще не дав жодної відповіді (0 із 12). Порожня робота отримає 0 із 9 автоматичних балів і використає спробу.'
                    : confirmTier === 'partial'
                      ? `Заповнено ${answeredCount} із 12 завдань. Після здачі повернутися та змінити відповіді буде неможливо.`
                      : 'Усі 12 завдань заповнено. Після здачі роботу буде зафіксовано, а змінити відповіді буде неможливо.'}
                </p>
              </div>
            </div>

            {confirmTier === 'partial' && unansweredNums.length > 0 && (
              <div className="bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#B45309] dark:text-[#E0A83B]">
                  Незаповнені або незмінені завдання ({unansweredNums.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {unansweredNums.map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => {
                        setConfirmModalOpen(false);
                        scrollToQuestion(num);
                      }}
                      className="px-2.5 py-1 text-xs font-mono-tabular font-semibold bg-white dark:bg-[#161B22] border border-[#CBD5E1] dark:border-[#2B3440] rounded hover:border-[#4338CA] dark:hover:border-[#E0A83B] text-[#4338CA] dark:text-[#E0A83B] cursor-pointer"
                    >
                      № {num}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#2B3440] transition-colors cursor-pointer"
              >
                {confirmTier === 'empty'
                  ? 'Повернутися до завдань'
                  : 'Повернутися до тесту'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmModalOpen(false);
                  onConfirmSubmit();
                }}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                  confirmTier === 'empty'
                    ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                    : 'bg-[#4338CA] hover:bg-[#3730A3] dark:bg-[#E0A83B] dark:hover:bg-[#C9942A] text-white dark:text-[#0E1116]'
                }`}
              >
                {confirmTier === 'empty'
                  ? 'Так, здати порожню роботу'
                  : 'Здати роботу'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
