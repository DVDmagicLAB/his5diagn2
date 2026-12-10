import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudCheck,
  FileWarning,
  Info,
  Printer,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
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
  onPasteBlocked: () => void;
}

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
        ? 'bg-[#15803D]/[0.08] border-[#15803D]/30 text-[#14532D]'
        : fb.status === 'partial'
          ? 'bg-[#B45309]/[0.09] border-[#B45309]/30 text-[#78350F]'
          : 'bg-[#B91C1C]/[0.08] border-[#B91C1C]/30 text-[#7F1D1D]';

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
      {/* Compact Sticky Exam Bar (no pause button, strictly under 15% mobile height) */}
      <div className="sticky top-0 z-20 bg-[#FBF8F1]/95 backdrop-blur-sm border-b border-[#E2D9C8] no-print">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2 text-xs sm:text-sm text-[#1E2433]">
            <span className="font-semibold truncate max-w-[160px] sm:max-w-xs">
              {studentName}
            </span>
            <span className="text-[#5B6478] hidden sm:inline">({studentClass})</span>
            <span className="text-[#CBBFA8]" aria-hidden="true">·</span>
            <span className="font-medium text-[#223A6E] whitespace-nowrap shrink-0">
              {variant.name}
            </span>
            <span className="text-[#CBBFA8] hidden md:inline" aria-hidden="true">·</span>
            <span className="text-[#5B6478] hidden md:inline font-mono-tabular whitespace-nowrap shrink-0">
              Відповідей: {answeredCount}/12
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!isSubmitted ? (
              <div
                aria-live="polite"
                className={`inline-flex items-center gap-1.5 font-mono-tabular text-sm font-semibold whitespace-nowrap ${
                  isLowTime ? 'text-[#B91C1C]' : 'text-[#223A6E]'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>{formatDuration(remainingSeconds)}</span>
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#15803D] whitespace-nowrap">
                Роботу завершено
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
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
          <section className="bg-[#223A6E] text-white rounded-xl p-6 sm:p-8 space-y-5 no-print">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs text-white/75 tracking-wide">
                  {studentName} ({studentClass}) · {variant.name} · Спроба № {attemptNumber} · Час виконання: {formatDuration(elapsedSeconds)}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
                  {submissionStatus === 'graded' && typeof teacherScoreQ12 === 'number'
                    ? `Підсумкова оцінка: ${formatScoreUa(gradedResult.autoScore + teacherScoreQ12)} із 12 балів`
                    : `Автоматичний результат (завд. 1–11): ${formatScoreUa(gradedResult.autoScore)} із 9 балів`}
                </h2>
                <p className="text-sm text-white/85">
                  {submissionStatus === 'graded' && typeof teacherScoreQ12 === 'number'
                    ? `Завдання 1–11: ${formatScoreUa(gradedResult.autoScore)} / 9 б. · Завдання № 12 (оцінка вчителя): ${formatScoreUa(teacherScoreQ12)} / 3 б.`
                    : 'До 3 додаткових балів виставляє вчитель після перевірки розгорнутої відповіді № 12 (максимум 12 балів).'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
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
                      ? 'bg-white/10 text-white/45 border-white/15 cursor-not-allowed'
                      : 'bg-white text-[#223A6E] border-white hover:bg-[#F3EDE0] cursor-pointer'
                  }`}
                >
                  <Printer className="w-4 h-4" />
                  Друк / Зберегти PDF
                </button>
              </div>
            </div>

            {showLocalIntegrityBlock && (
              <div className="bg-white/10 border border-white/20 rounded-lg p-4 space-y-2 no-print">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {hasIntegrityFlags ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                      <span className="text-amber-200">
                        Контроль академічної доброчесності (локальний режим)
                      </span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span className="text-emerald-200">
                        Контроль академічної доброчесності (локальний режим)
                      </span>
                    </>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
                  <div className="bg-white/10 rounded-md px-3 py-2">
                    <p className="text-white/70">Виходи з вкладки</p>
                    <p className="font-mono-tabular text-sm font-bold text-white mt-0.5">
                      {tabSwitchCount}
                    </p>
                  </div>
                  <div className="bg-white/10 rounded-md px-3 py-2">
                    <p className="text-white/70">Час поза вкладкою</p>
                    <p className="font-mono-tabular text-sm font-bold text-white mt-0.5">
                      {formatDuration(awaySeconds)}
                    </p>
                  </div>
                  <div className="bg-white/10 rounded-md px-3 py-2">
                    <p className="text-white/70">Спроби вставки у № 12</p>
                    <p className="font-mono-tabular text-sm font-bold text-white mt-0.5">
                      {pasteAttemptCount}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {teacherComment && (
              <div className="bg-white/10 border border-white/20 rounded-lg p-3.5 text-sm">
                <span className="font-semibold">Коментар учителя:</span> {teacherComment}
              </div>
            )}

            <div className="pt-3 border-t border-white/15 flex flex-wrap items-center gap-3 text-xs text-white/85 no-print">
              {isSavingCloud ? (
                <span>Збереження результату у хмарний журнал...</span>
              ) : savedToCloud ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-200 font-medium">
                  <CloudCheck className="w-4 h-4" />
                  Роботу збережено у хмарному журналі класу для перевірки вчителем (кнопка PDF неактивна).
                </span>
              ) : cloudError ? (
                <span className="inline-flex items-center gap-1.5 text-amber-200">
                  <AlertCircle className="w-4 h-4" />
                  {cloudError}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  Роботу виконано без входу в Google — збережи результат у PDF (з показниками доброчесності) і надішли вчителю.
                </span>
              )}
            </div>
          </section>
        )}

        {/* Question Navigator Strip */}
        {!isSubmitted && (
          <nav
            aria-label="Навігація по завданнях"
            className="bg-white border border-[#E2D9C8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 no-print"
          >
            <span className="text-xs font-semibold text-[#5B6478]">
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
                        ? 'bg-[#FBF8F1] border-[#E2D9C8] text-[#5B6478] hover:border-[#223A6E] hover:text-[#223A6E]'
                        : 'bg-[#223A6E] border-[#223A6E] text-white'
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
        <section className="bg-white border border-[#E2D9C8] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E2D9C8] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E2433]">
              І рівень · Початковий
            </h2>
            <span className="text-xs font-medium text-[#5B6478] font-mono-tabular">
              Завдання 1–6 · по 0,5 б. · максимум 3 б.
            </span>
          </div>

          <div className="divide-y divide-[#E2D9C8]">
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
                  <p className="font-semibold text-[#1E2433] text-[15px] sm:text-base mb-3.5 leading-snug">
                    {q.text}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {optionOrder.map((origIdx, visualIdx) => {
                      const opt = q.options[origIdx];
                      const isChosen = selected === origIdx;
                      const showRight = isSubmitted && origIdx === q.correct;
                      const showWrong = isSubmitted && isChosen && origIdx !== q.correct;

                      let optClass =
                        'bg-[#FBF8F1]/50 border-[#E2D9C8] text-[#1E2433] hover:border-[#223A6E]/50 hover:bg-[#FBF8F1]';
                      if (showRight) {
                        optClass = 'bg-[#15803D]/10 border-[#15803D] text-[#14532D]';
                      } else if (showWrong) {
                        optClass = 'bg-[#B91C1C]/10 border-[#B91C1C] text-[#7F1D1D]';
                      } else if (isChosen) {
                        optClass = 'bg-[#223A6E]/[0.07] border-[#223A6E] text-[#1E2433]';
                      }

                      return (
                        <label
                          key={origIdx}
                          className={`flex items-center gap-3 px-4 py-3 rounded-lg border text-sm transition-colors ${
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
                            className="w-4 h-4 accent-[#223A6E] shrink-0"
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
        <section className="bg-white border border-[#E2D9C8] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E2D9C8] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E2433]">
              ІІ рівень · Середній
            </h2>
            <span className="text-xs font-medium text-[#5B6478] font-mono-tabular">
              Завдання 7–9 · по 1 б. · максимум 3 б.
            </span>
          </div>

          <div className="divide-y divide-[#E2D9C8]">
            {/* Q7: Roman numerals */}
            <div id="question-block-7" className="py-5 first:pt-1 scroll-mt-20 print-break-avoid">
              <p
                onCopy={handlePreventCopy}
                onContextMenu={handlePreventContext}
                className={`font-semibold text-[#1E2433] text-[15px] sm:text-base mb-4 leading-snug ${antiCopyClass}`}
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
                        className={`block text-sm font-medium text-[#1E2433] ${antiCopyClass}`}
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
                          className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#FBF8F1]/60 border border-[#D8CEBC] rounded-lg text-[#1E2433] focus:outline-none focus:border-[#223A6E] focus:bg-white disabled:opacity-75"
                        />
                        {val.trim() && !isSubmitted && (
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono-tabular text-[#5B6478]">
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
              <p className="font-semibold text-[#1E2433] text-[15px] sm:text-base mb-3 leading-snug">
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
              <p className="font-semibold text-[#1E2433] text-[15px] sm:text-base mb-3 leading-snug">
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
        <section className="bg-white border border-[#E2D9C8] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E2D9C8] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E2433]">
              ІІІ рівень · Достатній
            </h2>
            <span className="text-xs font-medium text-[#5B6478] font-mono-tabular">
              Завдання 10–11 · по 1,5 б. · максимум 3 б.
            </span>
          </div>

          <div className="divide-y divide-[#E2D9C8]">
            {/* Q10: Chronological Math */}
            <div id="question-block-10" className="py-5 first:pt-1 scroll-mt-20 print-break-avoid">
              <p
                onCopy={handlePreventCopy}
                onContextMenu={handlePreventContext}
                className={`font-semibold text-[#1E2433] text-[15px] sm:text-base mb-4 leading-snug ${antiCopyClass}`}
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
                      className={`block text-sm font-medium text-[#1E2433] leading-snug ${antiCopyClass}`}
                    >
                      {task.label}
                    </label>
                    <input
                      id={`q10_${i}`}
                      type="number"
                      inputMode="numeric"
                      disabled={isSubmitted}
                      value={answers.q10[i]}
                      onChange={(e) => {
                        const next: [string, string] = [...answers.q10];
                        next[i] = e.target.value.slice(0, 20);
                        onChangeAnswers({ ...answers, q10: next });
                      }}
                      placeholder="Введи число років"
                      className="w-full px-3.5 py-2.5 text-sm font-mono-tabular bg-[#FBF8F1]/60 border border-[#D8CEBC] rounded-lg text-[#1E2433] focus:outline-none focus:border-[#223A6E] focus:bg-white disabled:opacity-75"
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
                <p className="font-semibold text-[#1E2433] text-[15px] sm:text-base leading-snug">
                  {variant.q11.prompt}
                </p>
                <span
                  className={`text-xs font-mono-tabular font-semibold whitespace-nowrap ${
                    answers.q11.length === 3 ? 'text-[#15803D]' : 'text-[#B87A28]'
                  }`}
                >
                  Обрано: {answers.q11.length} із 3
                </span>
              </div>

              {q11LimitWarning && !isSubmitted && (
                <p className="text-xs text-[#B45309] mb-3">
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
                    'bg-[#FBF8F1]/50 border-[#E2D9C8] text-[#1E2433] hover:border-[#223A6E]/50';
                  if (showRight) {
                    rowStyle = 'bg-[#15803D]/10 border-[#15803D] text-[#14532D]';
                  } else if (showWrong) {
                    rowStyle = 'bg-[#B91C1C]/10 border-[#B91C1C] text-[#7F1D1D]';
                  } else if (checked) {
                    rowStyle = 'bg-[#223A6E]/[0.07] border-[#223A6E] text-[#1E2433]';
                  }

                  return (
                    <label
                      key={st}
                      className={`flex items-start gap-3 px-4 py-3 rounded-lg border text-sm transition-colors ${
                        isSubmitted ? 'cursor-default' : 'cursor-pointer'
                      } ${rowStyle}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isSubmitted}
                        onChange={() => handleToggleQ11(i)}
                        className="w-4 h-4 mt-0.5 accent-[#223A6E] shrink-0"
                      />
                      <span className="leading-snug">{st}</span>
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
          className="bg-white border border-[#E2D9C8] rounded-xl p-6 sm:p-8 space-y-5 scroll-mt-20 print-break-avoid"
        >
          <div className="border-b border-[#E2D9C8] pb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E2433]">
              IV рівень · Високий
            </h2>
            <span className="text-xs font-medium text-[#5B6478] font-mono-tabular">
              Завдання 12 · перевіряє вчитель · до 3 б.
            </span>
          </div>

          <div
            onCopy={handlePreventCopy}
            onContextMenu={handlePreventContext}
            className={`space-y-4 ${antiCopyClass}`}
          >
            <p className="font-semibold text-[#1E2433] text-[15px] sm:text-base leading-relaxed">
              {variant.q12.prompt}
            </p>

            {/* Transparent Criteria Guide for 5th-grader */}
            <div className="bg-[#FBF8F1] border border-[#E2D9C8] rounded-lg p-4 space-y-2">
              <p className="text-xs font-semibold text-[#5B6478]">
                Що враховуватиме вчитель під час оцінювання (3 критерії по 1 балу):
              </p>
              <ol className="list-decimal list-inside space-y-1 text-xs sm:text-sm text-[#1E2433]/85">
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
              className="w-full px-4 py-3 text-[15px] leading-relaxed bg-[#FBF8F1]/60 border border-[#D8CEBC] rounded-lg text-[#1E2433] focus:outline-none focus:border-[#223A6E] focus:bg-white disabled:opacity-80 resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6478]">
              <span className="font-mono-tabular">
                Слів: {q12WordCount} · {answers.q12.length} / 3000 символів
              </span>
              {!isSubmitted && (
                <span>Вставка тексту вимкнена — пиши власними словами</span>
              )}
            </div>
          </div>

          {isSubmitted && (
            <div className="bg-[#F7EFE0] border border-[#B87A28]/35 rounded-lg p-4 text-sm text-[#1E2433] space-y-1.5">
              <p className="font-semibold text-[#78350F]">
                Завдання IV рівня (до 3 балів) оцінює вчитель.
              </p>
              <p className="text-sm text-[#1E2433]/90 leading-relaxed">
                <span className="font-medium">Орієнтовна еталонна відповідь для самоперевірки:</span>{' '}
                {variant.q12.modelAnswer}
              </p>
            </div>
          )}
        </section>

        {/* Submit Action Box */}
        {!isSubmitted && (
          <div className="bg-white border border-[#E2D9C8] rounded-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 no-print">
            <div className="text-sm text-[#5B6478]">
              {unansweredNums.length === 0 ? (
                <span className="text-[#15803D] font-medium">
                  Усі 12 завдань заповнено. Можна здавати роботу.
                </span>
              ) : (
                <span>
                  Заповнено <strong className="font-mono-tabular text-[#1E2433]">{answeredCount} із 12</strong> завдань.
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setConfirmModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#223A6E] text-white text-sm font-semibold rounded-lg hover:bg-[#1A2D57] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Завершити та здати роботу
            </button>
          </div>
        )}
      </div>

      {/* Custom Submission Confirmation Modal (replaces alert/confirm) */}
      {confirmModalOpen && !isSubmitted && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-submit-title"
          className="fixed inset-0 z-50 bg-[#1E2433]/50 backdrop-blur-[2px] flex items-center justify-center p-4 no-print"
        >
          <div className="max-w-md w-full bg-white border border-[#E2D9C8] rounded-xl p-6 space-y-5 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#F7EFE0] text-[#B87A28] flex items-center justify-center shrink-0">
                <FileWarning className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3
                  id="confirm-submit-title"
                  className="font-display text-lg font-bold text-[#1E2433]"
                >
                  Завершити діагностувальну роботу?
                </h3>
                <p className="text-sm text-[#5B6478] leading-relaxed">
                  Після здачі змінити відповіді або розпочати нову спробу на екрані результатів буде неможливо.
                </p>
              </div>
            </div>

            {unansweredNums.length > 0 && (
              <div className="bg-[#FBF8F1] border border-[#E2D9C8] rounded-lg p-3.5 space-y-2">
                <p className="text-xs font-semibold text-[#B45309]">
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
                      className="px-2.5 py-1 text-xs font-mono-tabular font-semibold bg-white border border-[#D8CEBC] rounded hover:border-[#223A6E] text-[#223A6E] cursor-pointer"
                    >
                      № {num}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#1E2433] bg-[#FBF8F1] border border-[#D8CEBC] rounded-lg hover:bg-[#F3EDE0] transition-colors cursor-pointer"
              >
                Повернутися до тесту
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmModalOpen(false);
                  onConfirmSubmit();
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#223A6E] rounded-lg hover:bg-[#1A2D57] transition-colors cursor-pointer"
              >
                Здати роботу
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
