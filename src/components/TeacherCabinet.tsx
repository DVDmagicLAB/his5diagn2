import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookCheck,
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  Hourglass,
  Loader2,
  LogIn,
  Printer,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { parseAndValidateBackupJson } from '../data/backupJson';
import { LICENSE_INFO } from '../data/licenseInfo';
import {
  formatDuration,
  formatScoreUa,
  OPTION_LETTERS,
  VARIANTS,
  type AiEvaluationResponse,
  type CriterionScore,
  type SubmissionRecord,
  type VariantData,
} from '../data/variants';
import {
  BOOTSTRAPPED_TEACHER_EMAIL,
  deleteSubmissionRecord,
  describeFirestoreError,
  fetchStudentMaxAttempts,
  grantStudentRetake,
  importBackupSubmission,
  MAX_ATTEMPTS_CAP,
  saveTeacherGrade,
  updateSubmissionAiSuggestion,
  type UserProfileData,
} from '../lib/firebase';

interface TeacherCabinetProps {
  userProfile: UserProfileData | null;
  authLoading: boolean;
  onGoogleSignIn: () => void;
  submissions: SubmissionRecord[];
  loadingGradebook: boolean;
  gradebookError: string | null;
  onNotify: (msg: string) => void;
}

interface ImportSummary {
  totalFiles: number;
  imported: number;
  duplicates: number;
  checksumWarnings: number;
  errors: string[];
}

const CRITERION_OPTIONS: CriterionScore[] = [0, 0.5, 1];
const IS_AI_EVAL_DISABLED = import.meta.env.VITE_DISABLE_AI_EVAL === 'true';

export function TeacherCabinet({
  userProfile,
  authLoading,
  onGoogleSignIn,
  submissions,
  loadingGradebook,
  gradebookError,
  onNotify,
}: TeacherCabinetProps) {
  const [activeTab, setActiveTab] = useState<'gradebook' | 'keys'>('gradebook');
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [variantFilter, setVariantFilter] = useState<'ALL' | '1' | '2' | '3'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'pending_q12' | 'graded'>('ALL');
  const [onlyTabSwitches, setOnlyTabSwitches] = useState(false);

  // Batch JSON backup import state
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const [importingJson, setImportingJson] = useState(false);
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null);

  // Selected submission for Q12 grading & retake control
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftCriteria, setDraftCriteria] = useState<[CriterionScore, CriterionScore, CriterionScore]>([0, 0, 0]);
  const [draftComment, setDraftComment] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<AiEvaluationResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [savingGrade, setSavingGrade] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedStudentMaxAttempts, setSelectedStudentMaxAttempts] = useState<number | null>(null);
  const [grantingRetake, setGrantingRetake] = useState(false);
  const [confirmRetakeOpen, setConfirmRetakeOpen] = useState(false);

  // Keys & Print controls
  const [keysVariant, setKeysVariant] = useState<0 | 1 | 2 | 3>(1);
  const [printMode, setPrintMode] = useState<'keys' | 'blank'>('keys');

  const selectedSubmission = useMemo(
    () => submissions.find((s) => s.id === selectedId) ?? null,
    [submissions, selectedId]
  );

  const isSelectedSyntheticBackup = Boolean(
    selectedSubmission?.studentUid.startsWith('backup_')
  );

  const uniqueClasses = useMemo(() => {
    const set = new Set(submissions.map((s) => s.studentClass).filter(Boolean));
    return Array.from(set).sort();
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (classFilter !== 'ALL' && s.studentClass !== classFilter) return false;
      if (variantFilter !== 'ALL' && String(s.variantId) !== variantFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (onlyTabSwitches && s.tabSwitchCount === 0 && s.pasteAttemptCount === 0) return false;
      if (q && !s.studentName.toLowerCase().includes(q) && !s.studentClass.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [submissions, searchQuery, classFilter, variantFilter, statusFilter, onlyTabSwitches]);

  const highestAttemptForSelectedStudent = useMemo(() => {
    if (!selectedSubmission) return 1;
    return submissions
      .filter((s) => s.studentUid === selectedSubmission.studentUid)
      .reduce((max, s) => Math.max(max, s.attemptNumber), 1);
  }, [submissions, selectedSubmission]);

  useEffect(() => {
    let cancelled = false;
    if (!selectedSubmission?.studentUid || selectedSubmission.studentUid.startsWith('backup_')) {
      setSelectedStudentMaxAttempts(null);
      return;
    }
    setSelectedStudentMaxAttempts(null);
    fetchStudentMaxAttempts(selectedSubmission.studentUid)
      .then((maxVal) => {
        if (!cancelled) setSelectedStudentMaxAttempts(maxVal);
      })
      .catch(() => {
        if (!cancelled) setSelectedStudentMaxAttempts(1);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSubmission?.studentUid]);

  const handleGrantRetake = async () => {
    if (!selectedSubmission || selectedSubmission.studentUid.startsWith('backup_')) return;
    setGrantingRetake(true);
    try {
      const nextMax = await grantStudentRetake(
        selectedSubmission.studentUid,
        highestAttemptForSelectedStudent
      );
      setSelectedStudentMaxAttempts(nextMax);
      setConfirmRetakeOpen(false);
      onNotify(
        `Перездачу для ${selectedSubmission.studentName} дозволено (доступно спроб: ${nextMax}).`
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message.startsWith('Профіль')
          ? err.message
          : describeFirestoreError(err);
      onNotify(`Не вдалося дозволити перездачу: ${msg}`);
    } finally {
      setGrantingRetake(false);
    }
  };

  const stats = useMemo(() => {
    const total = submissions.length;
    const pending = submissions.filter((s) => s.status === 'pending_q12').length;
    const graded = submissions.filter((s) => s.status === 'graded');
    const avgGraded =
      graded.length > 0
        ? graded.reduce((acc, s) => acc + s.totalScore, 0) / graded.length
        : 0;
    return { total, pending, gradedCount: graded.length, avgGraded };
  }, [submissions]);

  const openGradingPanel = (sub: SubmissionRecord) => {
    setSelectedId(sub.id);
    setDraftCriteria([...sub.q12CriteriaScores] as [CriterionScore, CriterionScore, CriterionScore]);
    setDraftComment(sub.teacherComment);
    setAiError(null);
    setAiResult(null);
  };

  const handleImportJsonFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    // Reset input value so the same file can be re-selected if needed
    e.target.value = '';
    if (files.length === 0) return;

    setImportingJson(true);
    const summary: ImportSummary = {
      totalFiles: files.length,
      imported: 0,
      duplicates: 0,
      checksumWarnings: 0,
      errors: [],
    };

    for (const file of files) {
      let parsed;
      try {
        const rawText = await file.text();
        parsed = parseAndValidateBackupJson(rawText);
      } catch (parseErr) {
        const reason =
          parseErr instanceof Error
            ? parseErr.message
            : 'Некоректний формат резервного JSON-файлу.';
        summary.errors.push(`${file.name}: ${reason}`);
        continue;
      }

      try {
        if (!parsed.checksumValid) {
          summary.checksumWarnings += 1;
        }

        const checksumLabel = parsed.checksumValid
          ? 'підтверджена'
          : 'УВАГА — не збігається';
        const importNote = `Імпортовано з резервного JSON (${file.name}) · Контрольна сума: ${checksumLabel}`;

        const result = await importBackupSubmission({
          submissionId: parsed.submissionId,
          studentUid: parsed.studentUid,
          studentName: parsed.studentName,
          studentClass: parsed.studentClass,
          variantId: parsed.variantId,
          attemptNumber: parsed.attemptNumber,
          tabSwitchCount: parsed.tabSwitchCount,
          awaySeconds: parsed.awaySeconds,
          pasteAttemptCount: parsed.pasteAttemptCount,
          durationSeconds: parsed.durationSeconds,
          autoScore: parsed.gradedResult.autoScore,
          answers: parsed.answers,
          questionScores: parsed.gradedResult.questionScores,
          importNote,
        });

        if (result.status === 'imported') {
          summary.imported += 1;
        } else {
          summary.duplicates += 1;
        }
      } catch (err) {
        summary.errors.push(`${file.name}: ${describeFirestoreError(err)}`);
      }
    }

    setImportSummary(summary);
    setImportingJson(false);

    if (summary.imported > 0) {
      onNotify(
        `Імпортовано JSON-робіт: ${summary.imported}${
          summary.duplicates > 0 ? `, дублікатів пропущено: ${summary.duplicates}` : ''
        }.`
      );
    } else if (summary.duplicates > 0 && summary.errors.length === 0) {
      onNotify(`Усі обрані файли (${summary.duplicates}) вже присутні в журналі.`);
    } else if (summary.errors.length > 0) {
      onNotify(`Імпорт завершено з помилками (${summary.errors.length}). Перевірте деталі нижче.`);
    }
  };

  const handleRequestAiEvaluation = async () => {
    if (!selectedSubmission) return;
    const variant = VARIANTS[selectedSubmission.variantId];
    setAiLoading(true);
    setAiError(null);

    try {
      const response = await fetch('/api/evaluate-q12', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: variant.id,
          prompt: variant.q12.prompt,
          modelAnswer: variant.q12.modelAnswer,
          criteria: variant.q12.criteria,
          studentAnswer: selectedSubmission.q12Answer,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Помилка сервера під час ШІ-оцінки.');
      }

      const evalData = data as AiEvaluationResponse;
      setAiResult(evalData);

      const formattedSummary = [
        evalData.teacherSummary,
        ...evalData.criteriaNotes.map((n, i) => `К${i + 1}: ${n}`),
      ]
        .filter(Boolean)
        .join('\n')
        .slice(0, 2000);

      await updateSubmissionAiSuggestion(
        selectedSubmission.id,
        evalData.criteriaScores,
        formattedSummary
      );
      onNotify('Попередню оцінку ШІ отримано. Перевірте бали та збережіть оцінку.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Не вдалося отримати ШІ-підказку.');
    } finally {
      setAiLoading(false);
    }
  };

  const applyAiToChecklist = () => {
    if (!selectedSubmission) return;
    if (aiResult) {
      setDraftCriteria([...aiResult.criteriaScores] as [CriterionScore, CriterionScore, CriterionScore]);
      if (!draftComment.trim() && aiResult.studentEncouragement) {
        setDraftComment(aiResult.studentEncouragement);
      }
      onNotify('Рекомендовані бали ШІ перенесено у чекліст.');
      return;
    }
    if (selectedSubmission.aiFeedback) {
      setDraftCriteria([...selectedSubmission.aiCriteriaScores] as [CriterionScore, CriterionScore, CriterionScore]);
      onNotify('Збережені рекомендації ШІ перенесено у чекліст.');
    }
  };

  const handleSaveGrade = async () => {
    if (!selectedSubmission || !userProfile) return;
    setSavingGrade(true);
    try {
      await saveTeacherGrade({
        submissionId: selectedSubmission.id,
        autoScore: selectedSubmission.autoScore,
        q12CriteriaScores: draftCriteria,
        teacherComment: draftComment,
        aiFeedback: selectedSubmission.aiFeedback,
        aiCriteriaScores: selectedSubmission.aiCriteriaScores,
        teacherUid: userProfile.uid,
      });
      onNotify(`Фінальну оцінку для ${selectedSubmission.studentName} збережено в журналі.`);
    } catch (err) {
      onNotify(`Помилка збереження: ${describeFirestoreError(err)}`);
    } finally {
      setSavingGrade(false);
    }
  };

  const handleDeleteSubmission = async (id: string) => {
    try {
      await deleteSubmissionRecord(id);
      if (selectedId === id) setSelectedId(null);
      setConfirmDeleteId(null);
      onNotify('Запис видалено з журналу.');
    } catch (err) {
      onNotify(`Не вдалося видалити запис: ${describeFirestoreError(err)}`);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Прізвище та ім’я',
      'Клас',
      'Варіант',
      'Спроба №',
      'Джерело',
      'Дата здачі',
      'Час виконання',
      'Виходи з вкладки',
      'Час поза вкладкою (с)',
      'Спроби вставки (№ 12)',
      'Автобал (1–11)',
      'Бал за № 12',
      'Підсумковий бал (з 12)',
      'Статус',
      'Коментар учителя',
    ];
    const escapeCsv = (val: string | number) => {
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };
    const rows = filteredSubmissions.map((s) => [
      s.studentName,
      s.studentClass,
      `Варіант ${s.variantId}`,
      s.attemptNumber,
      s.importedFromBackup ? 'Резервний JSON' : 'Хмарний журнал',
      s.submittedAt ? s.submittedAt.toLocaleString('uk-UA') : '',
      formatDuration(s.durationSeconds),
      s.tabSwitchCount,
      s.awaySeconds,
      s.pasteAttemptCount,
      formatScoreUa(s.autoScore),
      s.status === 'graded' ? formatScoreUa(s.q12Score) : '',
      s.status === 'graded' ? formatScoreUa(s.totalScore) : formatScoreUa(s.autoScore),
      s.status === 'graded' ? 'Оцінено' : 'Очікує перевірки № 12',
      s.teacherComment,
    ]);

    const csvContent =
      '\uFEFF' +
      [header.map(escapeCsv).join(';'), ...rows.map((r) => r.map(escapeCsv).join(';'))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `zhurnal_diagnostuvalna_2_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Таблицю журналу експортовано у CSV.');
  };

  // Access Gate: Not signed in or not a teacher
  if (!userProfile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#4338CA]/10 dark:bg-[#E0A83B]/15 text-[#4338CA] dark:text-[#E0A83B] flex items-center justify-center mx-auto">
            <BookCheck className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              Вхід у кабінет учителя
            </h1>
            <p className="text-sm text-[#475569] dark:text-[#9CA3AF] leading-relaxed">
              {IS_AI_EVAL_DISABLED
                ? 'Кабінет учителя захищено авторизацією Google (замість відкритого PIN-коду). Увійдіть під акаунтом учителя, щоб переглядати хмарний журнал класу, імпортувати резервні JSON-копії, оцінювати завдання № 12 та друкувати ключі.'
                : 'Кабінет учителя захищено авторизацією Google (замість відкритого PIN-коду). Увійдіть під акаунтом учителя, щоб переглядати хмарний журнал класу, імпортувати резервні JSON-копії, оцінювати завдання № 12 за допомогою ШІ та друкувати ключі.'}
            </p>
          </div>
          <button
            type="button"
            disabled={authLoading}
            onClick={onGoogleSignIn}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#4338CA] hover:bg-[#3730A3] dark:bg-[#E0A83B] dark:hover:bg-[#C9942A] text-white dark:text-[#0E1116] text-sm font-semibold rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {authLoading ? 'Авторизація...' : 'Увійти через Google'}
          </button>
        </div>
      </div>
    );
  }

  if (userProfile.role !== 'teacher') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#D97706]/10 dark:bg-amber-500/15 text-[#B45309] dark:text-[#E0A83B] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F172A] dark:text-[#F3F4F6]">
            Доступ лише для вчителя
          </h1>
          <p className="text-sm text-[#475569] dark:text-[#9CA3AF] leading-relaxed">
            Ви увійшли як <strong className="text-[#0F172A] dark:text-[#F3F4F6]">{userProfile.email}</strong> (роль учня). Ключі відповідей та журнал класу доступні лише авторизованому вчителю ({BOOTSTRAPPED_TEACHER_EMAIL}).
          </p>
        </div>
      </div>
    );
  }

  const keysVariantList: VariantData[] =
    keysVariant === 0
      ? [VARIANTS[1], VARIANTS[2], VARIANTS[3]]
      : [VARIANTS[keysVariant]];

  const draftQ12Sum = draftCriteria[0] + draftCriteria[1] + draftCriteria[2];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Teacher Header & Workspace Switch */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#2B3440] pb-5 no-print">
        <div>
          <p className="text-xs font-medium text-[#475569] dark:text-[#9CA3AF]">
            Кабінет учителя · {userProfile.email} · Опорний рік 2026
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-[#F3F4F6] mt-1">
            Журнал класу, перевірка № 12 та ключі
          </h1>
        </div>

        <div className="inline-flex items-center p-1 bg-[#E2E8F0]/70 dark:bg-[#1C232D] border border-[#CBD5E1]/70 dark:border-[#2B3440] rounded-lg self-start">
          <button
            type="button"
            onClick={() => setActiveTab('gradebook')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'gradebook'
                ? 'bg-white dark:bg-[#E0A83B] text-[#4338CA] dark:text-[#0E1116] shadow-xs'
                : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
            }`}
          >
            Журнал класу ({stats.total})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('keys')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'keys'
                ? 'bg-white dark:bg-[#E0A83B] text-[#4338CA] dark:text-[#0E1116] shadow-xs'
                : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
            }`}
          >
            Ключі та бланки для друку
          </button>
        </div>
      </div>

      {/* TAB 1: CLOUD GRADEBOOK & Q12 RUBRIC GRADING */}
      {activeTab === 'gradebook' && (
        <div className="space-y-6 no-print">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-4">
              <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">Усього здано робіт</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#0F172A] dark:text-[#F3F4F6] mt-1">
                {stats.total}
              </p>
            </div>
            <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-4">
              <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">Очікують перевірки № 12</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#B45309] dark:text-[#E0A83B] mt-1">
                {stats.pending}
              </p>
            </div>
            <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-4">
              <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">Повністю оцінено</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#15803D] dark:text-emerald-400 mt-1">
                {stats.gradedCount}
              </p>
            </div>
            <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-4">
              <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">Середній бал (оцінені)</p>
              <p className="font-mono-tabular text-2xl font-bold text-[#4338CA] dark:text-[#E0A83B] mt-1">
                {stats.gradedCount > 0 ? `${formatScoreUa(stats.avgGraded)} / 12` : '—'}
              </p>
            </div>
          </div>

          {/* Filters, Batch JSON Import & CSV Export */}
          <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#475569] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Пошук за прізвищем або класом..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B]"
              />
            </div>

            <select
              aria-label="Фільтр за класом"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B]"
            >
              <option value="ALL">Усі класи</option>
              {uniqueClasses.map((cls) => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>

            <select
              aria-label="Фільтр за варіантом"
              value={variantFilter}
              onChange={(e) => setVariantFilter(e.target.value as 'ALL' | '1' | '2' | '3')}
              className="px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B]"
            >
              <option value="ALL">Усі варіанти</option>
              <option value="1">Варіант 1</option>
              <option value="2">Варіант 2</option>
              <option value="3">Варіант 3</option>
            </select>

            <select
              aria-label="Фільтр за статусом"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | 'pending_q12' | 'graded')
              }
              className="px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B]"
            >
              <option value="ALL">Усі статуси</option>
              <option value="pending_q12">Очікує № 12</option>
              <option value="graded">Оцінено</option>
            </select>

            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs sm:text-sm text-[#0F172A] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={onlyTabSwitches}
                onChange={(e) => setOnlyTabSwitches(e.target.checked)}
                className="w-4 h-4 accent-[#4338CA] dark:accent-[#E0A83B]"
              />
              <span>З порушеннями (вкладки / вставка)</span>
            </label>

            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              multiple
              onChange={handleImportJsonFiles}
              className="hidden"
            />
            <button
              type="button"
              disabled={importingJson}
              onClick={() => importInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white dark:text-[#0E1116] bg-[#4338CA] hover:bg-[#3730A3] dark:bg-[#E0A83B] dark:hover:bg-[#C9942A] rounded-lg disabled:opacity-55 transition-colors cursor-pointer whitespace-nowrap"
            >
              {importingJson ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              Імпортувати JSON-копію
            </button>

            <button
              type="button"
              disabled={filteredSubmissions.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#4338CA] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#2B3440] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Експорт CSV
            </button>
          </div>

          {/* Batch JSON Import Result Banner */}
          {importSummary && (
            <div className="bg-white dark:bg-[#161B22] border border-[#CBD5E1] dark:border-[#2B3440] rounded-xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <FileJson className="w-5 h-5 text-[#4338CA] dark:text-[#E0A83B] shrink-0 mt-0.5" />
                  <div className="space-y-1 text-sm">
                    <p className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                      Результат пакетного імпорту резервних копій ({importSummary.totalFiles} файл.)
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#9CA3AF] font-mono-tabular">
                      Імпортовано: <strong className="text-[#15803D] dark:text-emerald-400">{importSummary.imported}</strong>
                      {' · '}Пропущено дублікатів: <strong className="text-[#0F172A] dark:text-[#F3F4F6]">{importSummary.duplicates}</strong>
                      {importSummary.checksumWarnings > 0 && (
                        <>
                          {' · '}Попереджень контрольної суми:{' '}
                          <strong className="text-[#B45309] dark:text-[#E0A83B]">
                            {importSummary.checksumWarnings}
                          </strong>
                        </>
                      )}
                      {importSummary.errors.length > 0 && (
                        <>
                          {' · '}Помилок:{' '}
                          <strong className="text-[#DC2626] dark:text-red-400">
                            {importSummary.errors.length}
                          </strong>
                        </>
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Закрити зведення імпорту"
                  onClick={() => setImportSummary(null)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-[#475569] dark:text-[#9CA3AF] hover:bg-[#F1F5F9] dark:hover:bg-[#2B3440] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {importSummary.errors.length > 0 && (
                <ul className="list-disc list-inside text-xs text-[#B91C1C] dark:text-red-300 bg-[#DC2626]/5 dark:bg-red-500/10 border border-[#DC2626]/20 dark:border-red-500/25 rounded-lg p-3 space-y-1">
                  {importSummary.errors.map((errMsg) => (
                    <li key={errMsg}>{errMsg}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {gradebookError && (
            <div className="bg-[#DC2626]/10 dark:bg-red-500/15 border border-[#DC2626]/30 dark:border-red-500/35 text-[#7F1D1D] dark:text-red-200 rounded-xl p-4 text-sm">
              Помилка завантаження журналу: {gradebookError}
            </div>
          )}

          {/* Split Workspace: Table + Selected Q12 Grading Drawer/Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className={selectedSubmission ? 'lg:col-span-6' : 'lg:col-span-12'}>
              <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl overflow-hidden">
                {loadingGradebook ? (
                  <div className="p-10 text-center text-sm text-[#475569] dark:text-[#9CA3AF]">
                    Завантаження хмарного журналу...
                  </div>
                ) : filteredSubmissions.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                      Поки немає робіт за обраними фільтрами
                    </p>
                    <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                      Щойно учні здадуть роботу після входу через Google або ви імпортуєте резервну JSON-копію, результати миттєво з’являться тут.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#F8FAFC] dark:bg-[#1C232D] border-b border-[#E2E8F0] dark:border-[#2B3440] text-xs font-semibold text-[#475569] dark:text-[#9CA3AF]">
                          <th className="py-3 px-4">Учень / Клас</th>
                          <th className="py-3 px-2.5">Вар.</th>
                          <th className="py-3 px-2.5">Доброчесність</th>
                          <th className="py-3 px-2.5 text-right">1–11</th>
                          <th className="py-3 px-2.5 text-right">№ 12</th>
                          <th className="py-3 px-2.5 text-right">Разом</th>
                          <th className="py-3 px-4">Статус</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#2B3440]">
                        {filteredSubmissions.map((sub) => {
                          const isSelected = sub.id === selectedId;
                          const isGraded = sub.status === 'graded';
                          const hasIntegrityFlags =
                            sub.tabSwitchCount > 0 || sub.pasteAttemptCount > 0;
                          const isSevereIntegrity =
                            sub.tabSwitchCount >= 3 || sub.pasteAttemptCount >= 2;
                          const integrityParts: string[] = [];
                          if (sub.tabSwitchCount > 0) {
                            integrityParts.push(`${sub.tabSwitchCount} вих.`);
                          }
                          if (sub.pasteAttemptCount > 0) {
                            integrityParts.push(`${sub.pasteAttemptCount} вст.`);
                          }
                          return (
                            <tr
                              key={sub.id}
                              onClick={() => openGradingPanel(sub)}
                              className={`transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#4338CA]/[0.08] dark:bg-[#E0A83B]/10'
                                  : 'hover:bg-[#F8FAFC] dark:hover:bg-[#1C232D]/60'
                              }`}
                            >
                              <td className="py-3 px-4">
                                <p className="font-semibold text-[#0F172A] dark:text-[#F3F4F6] leading-snug">
                                  {sub.studentName}
                                </p>
                                <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                                  {sub.studentClass} · Сп.{sub.attemptNumber}
                                  {sub.importedFromBackup && (
                                    <span className="ml-1 font-semibold text-[#4338CA] dark:text-[#E0A83B]">
                                      · JSON
                                    </span>
                                  )}
                                  {sub.submittedAt
                                    ? ` · ${sub.submittedAt.toLocaleDateString('uk-UA', {
                                        day: '2-digit',
                                        month: '2-digit',
                                      })} ${sub.submittedAt.toLocaleTimeString('uk-UA', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })}`
                                    : ''}
                                </p>
                              </td>
                              <td className="py-3 px-2.5 font-mono-tabular text-xs text-[#475569] dark:text-[#9CA3AF]">
                                В{sub.variantId}
                              </td>
                              <td className="py-3 px-2.5 font-mono-tabular text-xs whitespace-nowrap">
                                {!hasIntegrityFlags ? (
                                  <span className="text-[#475569] dark:text-[#9CA3AF]">0</span>
                                ) : (
                                  <span
                                    className={`inline-flex items-center gap-1 font-semibold ${
                                      isSevereIntegrity
                                        ? 'text-[#DC2626] dark:text-red-400'
                                        : 'text-[#B45309] dark:text-[#E0A83B]'
                                    }`}
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    {integrityParts.join(' · ')}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-2.5 text-right font-mono-tabular text-[#0F172A] dark:text-[#F3F4F6]">
                                {formatScoreUa(sub.autoScore)}
                              </td>
                              <td className="py-3 px-2.5 text-right font-mono-tabular text-[#0F172A] dark:text-[#F3F4F6]">
                                {isGraded ? formatScoreUa(sub.q12Score) : '—'}
                              </td>
                              <td className="py-3 px-2.5 text-right font-mono-tabular font-bold text-[#4338CA] dark:text-[#E0A83B]">
                                {isGraded ? `${formatScoreUa(sub.totalScore)}/12` : `${formatScoreUa(sub.autoScore)}/9`}
                              </td>
                              <td className="py-3 px-4">
                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${
                                    isGraded
                                      ? 'text-[#15803D] dark:text-emerald-400'
                                      : 'text-[#B45309] dark:text-[#E0A83B]'
                                  }`}
                                >
                                  {isGraded ? (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Оцінено
                                    </>
                                  ) : (
                                    <>
                                      <Hourglass className="w-3.5 h-3.5" />
                                      Перевірити № 12
                                    </>
                                  )}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Q12 Rubric & AI Evaluation Panel */}
            {selectedSubmission && (
              <div className="lg:col-span-6 bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] dark:border-[#2B3440] pb-4">
                  <div>
                    <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                      {selectedSubmission.studentClass} · {VARIANTS[selectedSubmission.variantId].name} · Час: {formatDuration(selectedSubmission.durationSeconds)}
                    </p>
                    <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F3F4F6] mt-0.5">
                      {selectedSubmission.studentName}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Видалити запис"
                      onClick={() => setConfirmDeleteId(selectedSubmission.id)}
                      className="w-9 h-9 flex items-center justify-center rounded-lg text-[#475569] dark:text-[#9CA3AF] hover:text-[#DC2626] dark:hover:text-red-400 hover:bg-[#DC2626]/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Закрити панель"
                      onClick={() => setSelectedId(null)}
                      className="w-9 h-9 flex items-center justify-center rounded-lg text-[#475569] dark:text-[#9CA3AF] hover:bg-[#F1F5F9] dark:hover:bg-[#2B3440] transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Backup JSON Import Audit Note */}
                {selectedSubmission.importedFromBackup && (
                  <div className="bg-[#EEF2FF]/75 dark:bg-[#E0A83B]/10 border border-[#4338CA]/25 dark:border-[#E0A83B]/35 rounded-lg p-3 text-xs text-[#1E293B] dark:text-[#F3F4F6] flex items-start gap-2.5">
                    <FileJson className="w-4 h-4 text-[#4338CA] dark:text-[#E0A83B] shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-semibold text-[#3730A3] dark:text-[#E0A83B]">
                        Імпортовано з резервної копії (JSON)
                      </p>
                      <p className="text-[#475569] dark:text-[#D1D5DB] leading-relaxed">
                        {selectedSubmission.importNote || 'Автоматичні бали незалежно перераховано під час імпорту.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Academic Integrity & Retake Control */}
                <div className="bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                      {selectedSubmission.tabSwitchCount === 0 &&
                      selectedSubmission.pasteAttemptCount === 0 ? (
                        <>
                          <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] dark:text-emerald-400" />
                          <span>Контроль доброчесності · Спроба № {selectedSubmission.attemptNumber}</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] dark:text-[#E0A83B]" />
                          <span>Контроль доброчесності · Спроба № {selectedSubmission.attemptNumber}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[#475569] dark:text-[#9CA3AF] font-mono-tabular">
                      Виходів із вкладки:{' '}
                      <strong className="text-[#0F172A] dark:text-[#F3F4F6]">
                        {selectedSubmission.tabSwitchCount}
                      </strong>
                      {' · '}Поза вкладкою:{' '}
                      <strong className="text-[#0F172A] dark:text-[#F3F4F6]">
                        {formatDuration(selectedSubmission.awaySeconds)}
                      </strong>
                      {' · '}Спроб вставки у № 12:{' '}
                      <strong
                        className={
                          selectedSubmission.pasteAttemptCount > 0
                            ? 'text-[#B45309] dark:text-[#E0A83B]'
                            : 'text-[#0F172A] dark:text-[#F3F4F6]'
                        }
                      >
                        {selectedSubmission.pasteAttemptCount}
                      </strong>
                    </p>
                  </div>

                  <div className="shrink-0">
                    {isSelectedSyntheticBackup ? (
                      <span className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                        Локальний учень (без Google-акаунта)
                      </span>
                    ) : selectedStudentMaxAttempts === null ? (
                      <span className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                        Перевірка ліміту...
                      </span>
                    ) : selectedStudentMaxAttempts > highestAttemptForSelectedStudent ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Перездачу відкрито (ліміт: {selectedStudentMaxAttempts})
                      </span>
                    ) : selectedStudentMaxAttempts >= MAX_ATTEMPTS_CAP ? (
                      <span className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                        Досягнуто ліміт ({MAX_ATTEMPTS_CAP} спроб)
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRetakeOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] bg-white dark:bg-[#161B22] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#2B3440] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Дозволити перездачу
                      </button>
                    )}
                  </div>
                </div>

                {/* Compact Q1-Q11 breakdown */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#475569] dark:text-[#9CA3AF]">
                    <span>Автоматична частина (завд. 1–11)</span>
                    <span className="font-mono-tabular font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                      {formatScoreUa(selectedSubmission.autoScore)} / 9 б.
                    </span>
                  </div>
                  <div className="grid grid-cols-11 gap-1">
                    {selectedSubmission.questionScores.slice(0, 11).map((pts, idx) => (
                      <div
                        key={idx}
                        title={`Завдання № ${idx + 1}: ${formatScoreUa(pts)} б.`}
                        className={`py-1 rounded text-center font-mono-tabular text-[11px] border ${
                          pts > 0
                            ? 'bg-[#15803D]/10 dark:bg-emerald-500/15 border-[#15803D]/30 dark:border-emerald-500/35 text-[#14532D] dark:text-emerald-300'
                            : 'bg-[#DC2626]/8 dark:bg-red-500/15 border-[#DC2626]/25 dark:border-red-500/30 text-[#7F1D1D] dark:text-red-300'
                        }`}
                      >
                        {idx + 1}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Student's Q12 Answer */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#475569] dark:text-[#9CA3AF]">
                    Відповідь учня на завдання № 12:
                  </p>
                  <div className="bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-4 text-sm text-[#0F172A] dark:text-[#F3F4F6] leading-relaxed whitespace-pre-wrap">
                    {selectedSubmission.q12Answer.trim() || '(учень не заповнив відповідь)'}
                  </div>
                  <details className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                    <summary className="cursor-pointer font-medium text-[#4338CA] dark:text-[#E0A83B] hover:underline">
                      Показати умову та еталонну відповідь ({VARIANTS[selectedSubmission.variantId].name})
                    </summary>
                    <div className="mt-2 p-3 bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg space-y-1.5 text-[#0F172A] dark:text-[#F3F4F6]">
                      <p className="font-medium">
                        {VARIANTS[selectedSubmission.variantId].q12.prompt}
                      </p>
                      <p className="text-[#475569] dark:text-[#9CA3AF]">
                        <strong>Еталон:</strong>{' '}
                        {VARIANTS[selectedSubmission.variantId].q12.modelAnswer}
                      </p>
                    </div>
                  </details>
                </div>

                {/* AI Pre-Evaluation Assistant Block (hidden in static GitHub Pages builds) */}
                {!IS_AI_EVAL_DISABLED && (
                  <div className="bg-[#EEF2FF]/70 dark:bg-[#E0A83B]/10 border border-[#4338CA]/25 dark:border-[#E0A83B]/35 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#3730A3] dark:text-[#E0A83B] inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        ШІ-помічник перевірки № 12
                      </span>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={handleRequestAiEvaluation}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#4338CA] hover:bg-[#3730A3] dark:bg-[#E0A83B] dark:hover:bg-[#C9942A] text-white dark:text-[#0E1116] text-xs font-semibold rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {aiLoading ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Аналізую...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5" />
                            Отримати попередню оцінку ШІ
                          </>
                        )}
                      </button>
                    </div>

                    {aiError && (
                      <p className="text-xs text-[#DC2626] dark:text-red-400">{aiError}</p>
                    )}

                    {(aiResult || selectedSubmission.aiFeedback) && (
                      <div className="space-y-2.5 text-xs text-[#0F172A] dark:text-[#F3F4F6] bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#4338CA] dark:text-[#E0A83B]">
                            Пропозиція ШІ:{' '}
                            <span className="font-mono-tabular">
                              {formatScoreUa(
                                aiResult
                                  ? aiResult.totalSuggested
                                  : selectedSubmission.aiCriteriaScores[0] +
                                      selectedSubmission.aiCriteriaScores[1] +
                                      selectedSubmission.aiCriteriaScores[2]
                              )}{' '}
                              / 3 б.
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={applyAiToChecklist}
                            className="text-xs font-semibold text-[#4338CA] dark:text-[#E0A83B] hover:underline cursor-pointer"
                          >
                            Застосувати до чекліста
                          </button>
                        </div>
                        <p className="text-[#475569] dark:text-[#9CA3AF] whitespace-pre-line leading-relaxed">
                          {aiResult
                            ? [
                                aiResult.teacherSummary,
                                ...aiResult.criteriaNotes.map(
                                  (n, i) => `К${i + 1} (${formatScoreUa(aiResult.criteriaScores[i])} б.): ${n}`
                                ),
                              ].join('\n')
                            : selectedSubmission.aiFeedback}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Teacher Interactive 3-Criterion Checklist */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F3F4F6]">
                      Чекліст критеріїв учителя
                    </h3>
                    <span className="font-mono-tabular text-sm font-bold text-[#4338CA] dark:text-[#E0A83B]">
                      За № 12: {formatScoreUa(draftQ12Sum)} / 3 б.
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {VARIANTS[selectedSubmission.variantId].q12.criteria.map(
                      (criterion, idx) => (
                        <div
                          key={criterion}
                          className="p-3 rounded-lg border border-[#E2E8F0] dark:border-[#2B3440] bg-[#F8FAFC] dark:bg-[#1C232D]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <p className="text-xs sm:text-sm text-[#0F172A] dark:text-[#F3F4F6] leading-snug">
                            <strong className="mr-1">{idx + 1}.</strong>
                            {criterion}
                          </p>
                          <div className="inline-flex items-center p-0.5 bg-[#E2E8F0]/75 dark:bg-[#161B22] border border-[#CBD5E1]/70 dark:border-[#2B3440] rounded-lg shrink-0 self-start sm:self-center">
                            {CRITERION_OPTIONS.map((scoreVal) => {
                              const active = draftCriteria[idx] === scoreVal;
                              return (
                                <button
                                  key={scoreVal}
                                  type="button"
                                  onClick={() => {
                                    const next = [...draftCriteria] as [
                                      CriterionScore,
                                      CriterionScore,
                                      CriterionScore,
                                    ];
                                    next[idx] = scoreVal;
                                    setDraftCriteria(next);
                                  }}
                                  className={`px-3 py-1.5 text-xs font-mono-tabular font-semibold rounded-md transition-colors cursor-pointer ${
                                    active
                                      ? 'bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116]'
                                      : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                                  }`}
                                >
                                  {formatScoreUa(scoreVal)}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )
                    )}
                  </div>
                </div>

                {/* Teacher Comment */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="teacherComment"
                    className="block text-xs font-semibold text-[#475569] dark:text-[#9CA3AF]"
                  >
                    Коментар для учня (необов’язково):
                  </label>
                  <textarea
                    id="teacherComment"
                    rows={2}
                    maxLength={1500}
                    value={draftComment}
                    onChange={(e) => setDraftComment(e.target.value)}
                    placeholder="Наприклад: Молодець! Вдалі приклади збереження природи."
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg text-[#0F172A] dark:text-[#F3F4F6] placeholder:text-[#94A3B8] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#4338CA] dark:focus:border-[#E0A83B]"
                  />
                </div>

                {/* Save Final Grade Footer */}
                <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#2B3440] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#475569] dark:text-[#9CA3AF]">Підсумкова оцінка</p>
                    <p className="font-mono-tabular text-xl font-bold text-[#4338CA] dark:text-[#E0A83B]">
                      {formatScoreUa(selectedSubmission.autoScore + draftQ12Sum)} / 12 б.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={savingGrade}
                    onClick={handleSaveGrade}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold rounded-lg disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {savingGrade ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Збереження...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Зберегти фінальну оцінку
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ANSWER KEYS & PRINTABLE BLANK WORKSHEETS */}
      {activeTab === 'keys' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 no-print">
            <div className="flex flex-wrap items-center gap-1.5">
              {([1, 2, 3, 0] as const).map((vNum) => (
                <button
                  key={vNum}
                  type="button"
                  onClick={() => setKeysVariant(vNum)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    keysVariant === vNum
                      ? 'bg-[#4338CA] dark:bg-[#E0A83B] text-white dark:text-[#0E1116] border-[#4338CA] dark:border-[#E0A83B]'
                      : 'bg-[#F8FAFC] dark:bg-[#1C232D] text-[#0F172A] dark:text-[#F3F4F6] border-[#CBD5E1] dark:border-[#2B3440] hover:bg-[#EEF2FF] dark:hover:bg-[#2B3440]'
                  }`}
                >
                  {vNum === 0 ? 'Усі 3 варіанти' : `Варіант ${vNum}`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center p-1 bg-[#E2E8F0]/70 dark:bg-[#1C232D] border border-[#CBD5E1]/70 dark:border-[#2B3440] rounded-lg">
                <button
                  type="button"
                  onClick={() => setPrintMode('keys')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    printMode === 'keys'
                      ? 'bg-white dark:bg-[#E0A83B] text-[#4338CA] dark:text-[#0E1116]'
                      : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  Еталонні ключі
                </button>
                <button
                  type="button"
                  onClick={() => setPrintMode('blank')}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    printMode === 'blank'
                      ? 'bg-white dark:bg-[#E0A83B] text-[#4338CA] dark:text-[#0E1116]'
                      : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  Чистий бланк для учнів
                </button>
              </div>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#4338CA] hover:bg-[#3730A3] dark:bg-[#E0A83B] dark:hover:bg-[#C9942A] text-white dark:text-[#0E1116] text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                Друкувати / PDF
              </button>
            </div>
          </div>

          {printMode === 'keys' ? (
            <div className="space-y-8">
              {keysVariantList.map((v, vIdx) => {
                const l1Keys = v.level1
                  .map((q, i) => `${i + 1}-${OPTION_LETTERS[q.correct]} (${q.options[q.correct]})`)
                  .join('; ');
                const q8Ord = [...v.q8.items]
                  .sort((a, b) => a.correctPos - b.correctPos)
                  .map((x, i) => `${i + 1}) ${x.text}`);
                const q11Nums = v.q11.correctIndices.map((x) => x + 1).join(', ');

                return (
                  <div
                    key={v.id}
                    className={`bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 space-y-4 ${
                      vIdx > 0 ? 'print-page-break' : ''
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 border-b border-[#E2E8F0] dark:border-[#2B3440] pb-3">
                      <h2 className="font-display text-xl font-bold text-[#4338CA] dark:text-[#E0A83B]">
                        {v.name} — Еталонні відповіді
                      </h2>
                      <span className="text-xs text-[#475569] dark:text-[#9CA3AF]">
                        5 клас НУШ · ГР 1 — 8 б., ГР 2 — 2 б., ГР 3 — 2 б.
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm text-[#0F172A] dark:text-[#F3F4F6]">
                        <thead>
                          <tr className="bg-[#F8FAFC] dark:bg-[#1C232D] text-left text-xs font-semibold text-[#475569] dark:text-[#9CA3AF]">
                            <th className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 w-40">
                              Завдання
                            </th>
                            <th className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5">
                              Еталонна відповідь та розв’язання
                            </th>
                            <th className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 w-24 text-right">
                              Бали
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 font-semibold align-top">
                              Завд. 1–6 (І рівень)
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 align-top">
                              {l1Keys}
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 text-right font-mono-tabular align-top">
                              3 б. (×0,5)
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 font-semibold align-top">
                              Завд. 7 (Століття)
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 align-top space-y-1">
                              <div>
                                а) <strong className="font-mono-tabular">{v.q7.items[0].answer} ст.</strong> ({v.q7.items[0].label})
                              </div>
                              <div>
                                б) <strong className="font-mono-tabular">{v.q7.items[1].answer} ст.</strong> ({v.q7.items[1].label})
                              </div>
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 text-right font-mono-tabular align-top">
                              1 б.
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 font-semibold align-top">
                              Завд. 8 (Хронологія)
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 align-top space-y-0.5">
                              {q8Ord.map((line) => (
                                <div key={line}>{line}</div>
                              ))}
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 text-right font-mono-tabular align-top">
                              1 б.
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 font-semibold align-top">
                              Завд. 9 (Відповідність)
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 align-top font-mono-tabular">
                              1–<strong>{v.q9.correct[0]}</strong>, 2–<strong>{v.q9.correct[1]}</strong>, 3–<strong>{v.q9.correct[2]}</strong>
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 text-right font-mono-tabular align-top">
                              1 б.
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 font-semibold align-top">
                              Завд. 10 (Задачі, 2026)
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 align-top space-y-1">
                              <div>
                                А) <strong className="font-mono-tabular">{v.q10.tasks[0].formula}</strong> років
                              </div>
                              <div>
                                Б) <strong className="font-mono-tabular">{v.q10.tasks[1].formula}</strong> років (без 0-го року)
                              </div>
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 text-right font-mono-tabular align-top">
                              1,5 б.
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 font-semibold align-top">
                              Завд. 11 (3 з 5)
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 align-top">
                              Правильні номери: <strong className="font-mono-tabular">{q11Nums}</strong>
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 text-right font-mono-tabular align-top">
                              1,5 б.
                            </td>
                          </tr>
                          <tr>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 font-semibold align-top">
                              Завд. 12 (Відкрита)
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 align-top space-y-2">
                              <p>
                                <em>Еталон:</em> {v.q12.modelAnswer}
                              </p>
                              <ul className="list-disc list-inside text-xs text-[#475569] dark:text-[#9CA3AF] space-y-0.5">
                                {v.q12.criteria.map((c) => (
                                  <li key={c}>{c}</li>
                                ))}
                              </ul>
                            </td>
                            <td className="border border-[#E2E8F0] dark:border-[#2B3440] p-2.5 text-right font-mono-tabular align-top">
                              3 б.
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2B3440] text-[11px] text-[#475569] dark:text-[#9CA3AF]">
                      {LICENSE_INFO.protocolNotice}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Blank Student Printable Worksheets */
            <div className="space-y-8">
              {keysVariantList.map((v, vIdx) => (
                <article
                  key={v.id}
                  className={`bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-7 space-y-5 text-sm text-[#0F172A] dark:text-[#F3F4F6] ${
                    vIdx > 0 ? 'print-page-break' : ''
                  }`}
                >
                  <div className="border-b border-[#0F172A]/25 dark:border-[#2B3440] pb-3 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="font-display text-xl font-bold">
                        Діагностувальна робота № 2: Історичний час і простір · {v.name}
                      </h2>
                      <span className="text-xs font-mono-tabular">5 клас НУШ · 40 хв · 2026 р.</span>
                    </div>
                    <div className="flex flex-wrap gap-6 pt-1 text-xs">
                      <span>Прізвище та ім’я: ________________________________________</span>
                      <span>Клас: _______</span>
                      <span>Оцінка: _____ / 12</span>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="font-semibold text-xs uppercase tracking-wide text-[#475569] dark:text-[#9CA3AF]">
                      І рівень (по 0,5 б. — 3 бали)
                    </h3>
                    {v.level1.map((q) => (
                      <div key={q.id} className="print-break-avoid">
                        <p className="font-semibold">{q.text}</p>
                        <p className="text-xs mt-0.5">
                          {q.options
                            .map((opt, oi) => `${OPTION_LETTERS[oi]}) ${opt}`)
                            .join('   ·   ')}
                        </p>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#2B3440]">
                    <h3 className="font-semibold text-xs uppercase tracking-wide text-[#475569] dark:text-[#9CA3AF]">
                      ІІ рівень (по 1 б. — 3 бали)
                    </h3>
                    <div className="print-break-avoid">
                      <p className="font-semibold">{v.q7.prompt}</p>
                      <p className="text-xs mt-1">
                        {v.q7.items[0].label}: ______ ст. &nbsp;&nbsp;|&nbsp;&nbsp; {v.q7.items[1].label}: ______ ст.
                      </p>
                    </div>
                    <div className="print-break-avoid">
                      <p className="font-semibold">{v.q8.prompt}</p>
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {v.q8.items.map((it) => (
                          <li key={it.text}>[ ___ ] {it.text}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="print-break-avoid">
                      <p className="font-semibold">{v.q9.prompt}</p>
                      <div className="grid grid-cols-2 gap-4 mt-1 text-xs">
                        <div className="space-y-0.5">
                          {v.q9.terms.map((t) => (
                            <div key={t}>{t} — ___</div>
                          ))}
                        </div>
                        <div className="space-y-0.5">
                          {v.q9.defs.map((d) => (
                            <div key={d.code}>{d.text}</div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-[#E2E8F0] dark:border-[#2B3440]">
                    <h3 className="font-semibold text-xs uppercase tracking-wide text-[#475569] dark:text-[#9CA3AF]">
                      ІІІ рівень (по 1,5 б. — 3 бали)
                    </h3>
                    <div className="print-break-avoid space-y-1">
                      <p className="font-semibold">{v.q10.prompt}</p>
                      <p className="text-xs">{v.q10.tasks[0].label} Відповідь: __________ р.</p>
                      <p className="text-xs">{v.q10.tasks[1].label} Відповідь: __________ р.</p>
                    </div>
                    <div className="print-break-avoid">
                      <p className="font-semibold">{v.q11.prompt}</p>
                      <ul className="mt-1 space-y-0.5 text-xs">
                        {v.q11.statements.map((st) => (
                          <li key={st}>☐ {st}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[#E2E8F0] dark:border-[#2B3440] print-break-avoid">
                    <h3 className="font-semibold text-xs uppercase tracking-wide text-[#475569] dark:text-[#9CA3AF]">
                      IV рівень (до 3 балів)
                    </h3>
                    <p className="font-semibold">{v.q12.prompt}</p>
                    <div className="space-y-4 pt-3">
                      <div className="border-b border-[#94A3B8] dark:border-[#4B5563] h-5" />
                      <div className="border-b border-[#94A3B8] dark:border-[#4B5563] h-5" />
                      <div className="border-b border-[#94A3B8] dark:border-[#4B5563] h-5" />
                      <div className="border-b border-[#94A3B8] dark:border-[#4B5563] h-5" />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#2B3440] text-[11px] text-[#475569] dark:text-[#9CA3AF]">
                    {LICENSE_INFO.protocolNotice}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Retake Permission Confirmation Modal */}
      {confirmRetakeOpen && selectedSubmission && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0F172A]/55 dark:bg-black/70 flex items-center justify-center p-4 no-print"
        >
          <div className="max-w-sm w-full bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              Дозволити перездачу учню?
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#9CA3AF] leading-relaxed">
              Для <strong className="text-[#0F172A] dark:text-[#F3F4F6]">{selectedSubmission.studentName}</strong> буде відкрито додаткову спробу (№ {highestAttemptForSelectedStudent + 1}). Попередні результати залишаться в журналі для історії.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={grantingRetake}
                onClick={() => setConfirmRetakeOpen(false)}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#2B3440] cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                disabled={grantingRetake}
                onClick={handleGrantRetake}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white dark:text-[#0E1116] bg-[#4338CA] hover:bg-[#3730A3] dark:bg-[#E0A83B] dark:hover:bg-[#C9942A] rounded-lg disabled:opacity-60 cursor-pointer"
              >
                {grantingRetake && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Дозволити перездачу
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0F172A]/55 dark:bg-black/70 flex items-center justify-center p-4 no-print"
        >
          <div className="max-w-sm w-full bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-xl p-6 space-y-4 shadow-xl">
            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F3F4F6]">
              Видалити роботу з журналу?
            </h3>
            <p className="text-sm text-[#475569] dark:text-[#9CA3AF]">
              Цю дію неможливо скасувати. Запис буде остаточно видалено з хмарного журналу.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#CBD5E1] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#2B3440] cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={() => handleDeleteSubmission(confirmDeleteId)}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#DC2626] rounded-lg hover:bg-[#B91C1C] cursor-pointer"
              >
                Видалити
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
