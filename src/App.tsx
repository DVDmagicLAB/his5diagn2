import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, LogIn, LogOut, X } from 'lucide-react';
import {
  countAnsweredQuestions,
  createEmptyAnswers,
  DEFAULT_Q1TO6_OPTION_ORDER,
  EXAM_DURATION_SECONDS,
  generateShuffledOptionMatrix,
  gradeAnswers,
  pickRandomVariantId,
  VARIANTS,
  type GradedResult,
  type StudentAnswers,
  type SubmissionRecord,
} from './data/variants';
import {
  auth,
  ensureUserProfile,
  fetchStudentSubmissions,
  saveStudentSubmission,
  signInWithGooglePopup,
  signOutUser,
  subscribeTeacherSubmissions,
  subscribeUserProfile,
  testFirestoreConnection,
  type UserProfileData,
} from './lib/firebase';
import { StartScreen, type ActiveDraftSummary } from './components/StartScreen';
import { TestWorkspace } from './components/TestWorkspace';
import { TeacherCabinet } from './components/TeacherCabinet';
import { LicenseModal } from './components/LicenseModal';

type AppView = 'start' | 'test' | 'teacher';

interface StoredDraft {
  studentName: string;
  studentClass: string;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  startedAt: number;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount?: number;
  q1to6OptionOrder?: number[][];
  answers: StudentAnswers;
}

function isValidOptionOrderMatrix(matrix: unknown): matrix is number[][] {
  return (
    Array.isArray(matrix) &&
    matrix.length === 6 &&
    matrix.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 4 &&
        [0, 1, 2, 3].every((n) => row.includes(n))
    )
  );
}

const DRAFT_STORAGE_KEY = 'hist_diag2_active_draft_v1';
const LOCAL_COMPLETED_KEY = 'hist_diag2_local_completed_v1';

function readStoredDraft(): StoredDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraft;
    if (
      !parsed ||
      ![1, 2, 3].includes(parsed.variantId) ||
      typeof parsed.startedAt !== 'number' ||
      !parsed.answers
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const [view, setView] = useState<AppView>('start');
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState('5-А');

  // Auth & Firebase State
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [mySubmissions, setMySubmissions] = useState<SubmissionRecord[]>([]);
  const [loadingMySubs, setLoadingMySubs] = useState(false);

  // Teacher Gradebook State
  const [teacherSubmissions, setTeacherSubmissions] = useState<SubmissionRecord[]>([]);
  const [loadingGradebook, setLoadingGradebook] = useState(false);
  const [gradebookError, setGradebookError] = useState<string | null>(null);

  // Active Exam / Viewed Result State
  const [activeVariantId, setActiveVariantId] = useState<1 | 2 | 3 | null>(null);
  const [activeAttemptNumber, setActiveAttemptNumber] = useState<number>(1);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(EXAM_DURATION_SECONDS);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [awaySeconds, setAwaySeconds] = useState<number>(0);
  const [pasteAttemptCount, setPasteAttemptCount] = useState<number>(0);
  const [q1to6OptionOrder, setQ1to6OptionOrder] = useState<number[][]>(
    () => DEFAULT_Q1TO6_OPTION_ORDER.map((row) => [...row])
  );
  const [localCompletedOnce, setLocalCompletedOnce] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LOCAL_COMPLETED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [answers, setAnswers] = useState<StudentAnswers>(createEmptyAnswers);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [gradedResult, setGradedResult] = useState<GradedResult | null>(null);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [savedToCloud, setSavedToCloud] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [viewedTeacherScoreQ12, setViewedTeacherScoreQ12] = useState<number | undefined>(undefined);
  const [viewedTeacherComment, setViewedTeacherComment] = useState<string | undefined>(undefined);
  const [viewedStatus, setViewedStatus] = useState<'pending_q12' | 'graded' | undefined>(undefined);
  const [licenseModalOpen, setLicenseModalOpen] = useState(false);

  // Deduplication refs for tab-switch, away-time, and paste-attempt detectors
  const awayStartedAtRef = useRef<number | null>(null);
  const lastLeaveEventRef = useRef<number>(0);
  const tabSwitchCountRef = useRef<number>(0);
  const awaySecondsRef = useRef<number>(0);
  const pasteAttemptCountRef = useRef<number>(0);

  // Saved unfinished draft summary for Start screen
  const [draftSnapshot, setDraftSnapshot] = useState<StoredDraft | null>(() => readStoredDraft());

  // Toast notifications (replaces alert/prompt)
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4500);
  }, []);

  // Validate Firestore connection on initial mount
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Auth readiness listener + live user profile subscription (for instant teacher retake unlocks)
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser: User | null) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (!firebaseUser) {
        setUserProfile(null);
        setMySubmissions([]);
        setTeacherSubmissions([]);
        setAuthReady(true);
        return;
      }

      try {
        const profile = await ensureUserProfile(firebaseUser);
        setUserProfile(profile);
        setStudentName((prev) => (prev.trim() ? prev : profile.displayName));

        unsubProfile = subscribeUserProfile(
          firebaseUser.uid,
          firebaseUser.email || '',
          Boolean(firebaseUser.emailVerified),
          (liveProfile) => {
            setUserProfile(liveProfile);
          }
        );
      } catch (err) {
        console.error('Failed to ensure user profile:', err);
        notify('Не вдалося завантажити профіль користувача.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => {
      if (unsubProfile) unsubProfile();
      unsubAuth();
    };
  }, [notify]);

  // Load student's own cloud submissions when signed in
  const refreshMySubmissions = useCallback(async (uid: string) => {
    setLoadingMySubs(true);
    try {
      const records = await fetchStudentSubmissions(uid);
      setMySubmissions(records);
    } catch (err) {
      console.error('Error loading student submissions:', err);
    } finally {
      setLoadingMySubs(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !userProfile?.uid) return;
    refreshMySubmissions(userProfile.uid);
  }, [authReady, userProfile?.uid, refreshMySubmissions]);

  // Subscribe to live Teacher Gradebook only when teacher opens the app
  useEffect(() => {
    if (!authReady || userProfile?.role !== 'teacher') {
      setTeacherSubmissions([]);
      return;
    }

    setLoadingGradebook(true);
    setGradebookError(null);

    const unsubscribe = subscribeTeacherSubmissions(
      (records) => {
        setTeacherSubmissions(records);
        setLoadingGradebook(false);
      },
      (err) => {
        setGradebookError(err.message);
        setLoadingGradebook(false);
      }
    );

    return unsubscribe;
  }, [authReady, userProfile?.role]);

  // Keep refs synced with state for accurate snapshot on submit / event handlers
  useEffect(() => {
    tabSwitchCountRef.current = tabSwitchCount;
    awaySecondsRef.current = awaySeconds;
    pasteAttemptCountRef.current = pasteAttemptCount;
  }, [tabSwitchCount, awaySeconds, pasteAttemptCount]);

  const handlePasteBlocked = useCallback(() => {
    setPasteAttemptCount((prev) => {
      const next = Math.min(999, prev + 1);
      pasteAttemptCountRef.current = next;
      return next;
    });
    notify('Вставка скопійованого тексту вимкнена — напиши відповідь власними словами.');
  }, [notify]);

  // Tab-switch & away-time detector active ONLY during an unsubmitted exam
  useEffect(() => {
    if (view !== 'test' || isSubmitted || !startedAt) {
      awayStartedAtRef.current = null;
      return;
    }

    const recordLeave = () => {
      const now = Date.now();
      // Deduplicate simultaneous blur + visibilitychange within 800ms
      if (awayStartedAtRef.current !== null || now - lastLeaveEventRef.current < 800) {
        return;
      }
      lastLeaveEventRef.current = now;
      awayStartedAtRef.current = now;
      setTabSwitchCount((prev) => {
        const next = Math.min(999, prev + 1);
        tabSwitchCountRef.current = next;
        return next;
      });
    };

    const recordReturn = () => {
      if (awayStartedAtRef.current === null) return;
      const deltaSec = Math.max(0, Math.round((Date.now() - awayStartedAtRef.current) / 1000));
      awayStartedAtRef.current = null;
      if (deltaSec > 0) {
        setAwaySeconds((prev) => {
          const next = Math.min(2400, prev + deltaSec);
          awaySecondsRef.current = next;
          return next;
        });
      }
      notify(
        `Зафіксовано вихід із вкладки (всього: ${tabSwitchCountRef.current}). Будь ласка, виконуй роботу самостійно.`
      );
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordLeave();
      } else {
        recordReturn();
      }
    };

    const handleWindowBlur = () => {
      recordLeave();
    };

    const handleWindowFocus = () => {
      if (!document.hidden) {
        recordReturn();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [view, isSubmitted, startedAt, notify]);

  // Persist active draft locally whenever answers or integrity counters change during an active exam
  useEffect(() => {
    if (view !== 'test' || isSubmitted || !activeVariantId || !startedAt) return;
    const draft: StoredDraft = {
      studentName: studentName.trim() || 'Учень / Учениця',
      studentClass: studentClass.trim() || '5 клас',
      variantId: activeVariantId,
      attemptNumber: activeAttemptNumber,
      startedAt,
      tabSwitchCount,
      awaySeconds,
      pasteAttemptCount,
      q1to6OptionOrder,
      answers,
    };
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      setDraftSnapshot(draft);
    } catch {
      // Ignore storage quota issues
    }
  }, [
    view,
    isSubmitted,
    activeVariantId,
    activeAttemptNumber,
    startedAt,
    studentName,
    studentClass,
    tabSwitchCount,
    awaySeconds,
    pasteAttemptCount,
    q1to6OptionOrder,
    answers,
  ]);

  // Submission handler (used both manually and on timer expiration)
  const submitExam = useCallback(
    async (triggeredByTimeout = false) => {
      if (!activeVariantId || isSubmitted) return;
      const variant = VARIANTS[activeVariantId];
      const result = gradeAnswers(variant, answers);
      const usedSec = startedAt
        ? Math.min(EXAM_DURATION_SECONDS, Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))
        : 0;

      // Flush any in-progress away period
      let finalAwaySec = awaySecondsRef.current;
      if (awayStartedAtRef.current !== null) {
        finalAwaySec = Math.min(
          2400,
          finalAwaySec + Math.max(0, Math.round((Date.now() - awayStartedAtRef.current) / 1000))
        );
        awayStartedAtRef.current = null;
        setAwaySeconds(finalAwaySec);
      }
      const finalTabSwitches = tabSwitchCountRef.current;

      setIsSubmitted(true);
      setElapsedSeconds(usedSec);
      setGradedResult(result);
      setViewedStatus('pending_q12');
      setViewedTeacherScoreQ12(undefined);
      setViewedTeacherComment(undefined);
      setSavedToCloud(false);
      setCloudError(null);

      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
        if (!userProfile?.uid) {
          localStorage.setItem(LOCAL_COMPLETED_KEY, 'true');
          setLocalCompletedOnce(true);
        }
      } catch {
        // Ignore
      }
      setDraftSnapshot(null);

      if (triggeredByTimeout) {
        notify('Час (40 хвилин) вийшов! Роботу перевірено автоматично.');
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (userProfile?.uid) {
        setIsSavingCloud(true);
        try {
          await saveStudentSubmission({
            studentUid: userProfile.uid,
            studentName: studentName.trim() || userProfile.displayName,
            studentClass: studentClass.trim() || '5 клас',
            variantId: activeVariantId,
            attemptNumber: activeAttemptNumber,
            tabSwitchCount: finalTabSwitches,
            awaySeconds: finalAwaySec,
            pasteAttemptCount: pasteAttemptCountRef.current,
            durationSeconds: usedSec,
            autoScore: result.autoScore,
            answers,
            questionScores: result.questionScores,
          });
          setSavedToCloud(true);
          refreshMySubmissions(userProfile.uid);
        } catch (err) {
          console.error('Failed to save submission to Firestore:', err);
          setCloudError(
            'Не вдалося надіслати роботу в хмарний журнал. Збережіть роботу у PDF і надішліть вчителю.'
          );
        } finally {
          setIsSavingCloud(false);
        }
      }
    },
    [
      activeVariantId,
      activeAttemptNumber,
      isSubmitted,
      answers,
      startedAt,
      userProfile,
      studentName,
      studentClass,
      notify,
      refreshMySubmissions,
    ]
  );

  // Uninterrupted 40-minute countdown timer (NO pause)
  useEffect(() => {
    if (view !== 'test' || isSubmitted || !startedAt) return;

    const tick = () => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const left = Math.max(0, EXAM_DURATION_SECONDS - elapsed);
      setRemainingSeconds(left);
      if (left <= 0) {
        submitExam(true);
      }
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [view, isSubmitted, startedAt, submitExam]);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithGooglePopup();
      notify('Вхід через Google успішно виконано.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        notify('Не вдалося виконати вхід через Google. Спробуйте ще раз.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      if (view === 'teacher') setView('start');
      notify('Ви вийшли з акаунта.');
    } catch {
      notify('Помилка під час виходу з акаунта.');
    }
  };

  // Attempt limit calculations
  const highestSubmittedAttempt = useMemo(
    () => mySubmissions.reduce((max, s) => Math.max(max, s.attemptNumber), 0),
    [mySubmissions]
  );

  const usedAttemptsCount = userProfile
    ? Math.max(mySubmissions.length, highestSubmittedAttempt)
    : localCompletedOnce
      ? 1
      : 0;

  const maxAttemptsAllowed = userProfile ? userProfile.maxAttempts : 1;
  const nextAttemptNumber = usedAttemptsCount + 1;
  const isLockedByAttemptLimit = usedAttemptsCount >= maxAttemptsAllowed;

  // Start new exam with automatic random variant (1, 2, or 3)
  const handleStartExam = () => {
    if (isLockedByAttemptLimit) {
      notify('Спроби вичерпано. Повторне проходження можливе лише після дозволу вчителя.');
      return;
    }

    const cleanName = studentName.trim();
    const cleanClass = studentClass.trim();
    if (!cleanName || !cleanClass) {
      notify('Введіть, будь ласка, прізвище, ім’я та клас.');
      return;
    }

    const randomVariant = pickRandomVariantId();
    const now = Date.now();
    const freshAnswers = createEmptyAnswers();
    const freshOptionOrder = generateShuffledOptionMatrix();

    setActiveVariantId(randomVariant);
    setActiveAttemptNumber(nextAttemptNumber);
    setStartedAt(now);
    setRemainingSeconds(EXAM_DURATION_SECONDS);
    setElapsedSeconds(0);
    setTabSwitchCount(0);
    setAwaySeconds(0);
    setPasteAttemptCount(0);
    setQ1to6OptionOrder(freshOptionOrder);
    tabSwitchCountRef.current = 0;
    awaySecondsRef.current = 0;
    pasteAttemptCountRef.current = 0;
    awayStartedAtRef.current = null;
    setAnswers(freshAnswers);
    setIsSubmitted(false);
    setGradedResult(null);
    setSavedToCloud(false);
    setCloudError(null);
    setViewedStatus(undefined);
    setViewedTeacherScoreQ12(undefined);
    setViewedTeacherComment(undefined);
    setView('test');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Resume unfinished draft with original locked random variant, timestamp, option order, and integrity stats
  const handleResumeDraft = () => {
    const draft = readStoredDraft();
    if (!draft) {
      setDraftSnapshot(null);
      return;
    }
    const elapsed = Math.floor((Date.now() - draft.startedAt) / 1000);
    const left = Math.max(0, EXAM_DURATION_SECONDS - elapsed);
    const restoredPasteCount = draft.pasteAttemptCount || 0;
    const restoredOptionOrder = isValidOptionOrderMatrix(draft.q1to6OptionOrder)
      ? draft.q1to6OptionOrder
      : DEFAULT_Q1TO6_OPTION_ORDER.map((row) => [...row]);

    setStudentName(draft.studentName);
    setStudentClass(draft.studentClass);
    setActiveVariantId(draft.variantId);
    setActiveAttemptNumber(draft.attemptNumber || nextAttemptNumber);
    setStartedAt(draft.startedAt);
    setRemainingSeconds(left);
    setTabSwitchCount(draft.tabSwitchCount || 0);
    setAwaySeconds(draft.awaySeconds || 0);
    setPasteAttemptCount(restoredPasteCount);
    setQ1to6OptionOrder(restoredOptionOrder);
    tabSwitchCountRef.current = draft.tabSwitchCount || 0;
    awaySecondsRef.current = draft.awaySeconds || 0;
    pasteAttemptCountRef.current = restoredPasteCount;
    awayStartedAtRef.current = null;
    setAnswers(draft.answers);
    setIsSubmitted(false);
    setGradedResult(null);
    setSavedToCloud(false);
    setCloudError(null);
    setView('test');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Open a previously submitted cloud work in read-only review mode
  const handleViewPastSubmission = (sub: SubmissionRecord) => {
    const reconstructed: StudentAnswers = {
      q1to6: [
        sub.q1to6[0] ?? -1,
        sub.q1to6[1] ?? -1,
        sub.q1to6[2] ?? -1,
        sub.q1to6[3] ?? -1,
        sub.q1to6[4] ?? -1,
        sub.q1to6[5] ?? -1,
      ],
      q7: [sub.q7[0] ?? '', sub.q7[1] ?? ''],
      q8: [
        sub.q8[0] ?? 0,
        sub.q8[1] ?? 1,
        sub.q8[2] ?? 2,
        sub.q8[3] ?? 3,
      ],
      q8Interacted: true,
      q9: [sub.q9[0] ?? '', sub.q9[1] ?? '', sub.q9[2] ?? ''],
      q10: [sub.q10[0] ?? '', sub.q10[1] ?? ''],
      q11: sub.q11 ?? [],
      q12: sub.q12Answer,
    };

    const variant = VARIANTS[sub.variantId];
    const result = gradeAnswers(variant, reconstructed);

    setStudentName(sub.studentName);
    setStudentClass(sub.studentClass);
    setActiveVariantId(sub.variantId);
    setActiveAttemptNumber(sub.attemptNumber);
    setStartedAt(null);
    setElapsedSeconds(sub.durationSeconds);
    setTabSwitchCount(sub.tabSwitchCount);
    setAwaySeconds(sub.awaySeconds);
    setPasteAttemptCount(sub.pasteAttemptCount);
    setQ1to6OptionOrder(DEFAULT_Q1TO6_OPTION_ORDER.map((row) => [...row]));
    setAnswers(reconstructed);
    setIsSubmitted(true);
    setGradedResult(result);
    setSavedToCloud(true);
    setCloudError(null);
    setViewedStatus(sub.status);
    setViewedTeacherScoreQ12(sub.status === 'graded' ? sub.q12Score : undefined);
    setViewedTeacherComment(sub.teacherComment || undefined);
    setView('test');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeDraftSummary: ActiveDraftSummary | null = useMemo(() => {
    if (!draftSnapshot) return null;
    const elapsed = Math.floor((Date.now() - draftSnapshot.startedAt) / 1000);
    const left = EXAM_DURATION_SECONDS - elapsed;
    if (left <= 0) return null;
    return {
      studentName: draftSnapshot.studentName,
      studentClass: draftSnapshot.studentClass,
      variantId: draftSnapshot.variantId,
      remainingSeconds: left,
      answeredCount: countAnsweredQuestions(draftSnapshot.answers),
    };
  }, [draftSnapshot]);

  const activeVariant = activeVariantId ? VARIANTS[activeVariantId] : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF8F1] text-[#1E2433]">
      {/* Strict 3-Zone Top Bar Contract (single row, gap-8, no extra subtitles/pills) */}
      <header className="bg-white border-b border-[#E2D9C8] no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('start')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#223A6E] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
          >
            Історичний атлас
          </button>

          {/* Zone 2: Clean Single-Line Text Nav Links */}
          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setView('start')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                view === 'start'
                  ? 'border-[#223A6E] text-[#223A6E]'
                  : 'border-transparent text-[#5B6478] hover:text-[#1E2433]'
              }`}
            >
              Головна
            </button>

            {activeVariant && (
              <button
                type="button"
                onClick={() => setView('test')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  view === 'test'
                    ? 'border-[#223A6E] text-[#223A6E]'
                    : 'border-transparent text-[#5B6478] hover:text-[#1E2433]'
                }`}
              >
                {isSubmitted ? 'Результат' : 'Поточна робота'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setView('teacher')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                view === 'teacher'
                  ? 'border-[#223A6E] text-[#223A6E]'
                  : 'border-transparent text-[#5B6478] hover:text-[#1E2433]'
              }`}
            >
              Кабінет учителя
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            {userProfile ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1E2433] bg-[#FBF8F1] border border-[#D8CEBC] rounded-lg hover:bg-[#F3EDE0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="max-w-[110px] truncate hidden sm:inline">
                  {userProfile.displayName}
                </span>
                <span className="sm:hidden">Вийти</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#223A6E] rounded-lg hover:bg-[#1A2D57] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Увійти
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'start' && (
          <StartScreen
            studentName={studentName}
            studentClass={studentClass}
            onChangeStudentName={setStudentName}
            onChangeStudentClass={setStudentClass}
            onStartExam={handleStartExam}
            activeDraft={activeDraftSummary}
            onResumeDraft={handleResumeDraft}
            userProfile={userProfile}
            authLoading={authLoading}
            onGoogleSignIn={handleGoogleSignIn}
            mySubmissions={mySubmissions}
            loadingSubmissions={loadingMySubs}
            onViewSubmission={handleViewPastSubmission}
            isLockedByAttemptLimit={isLockedByAttemptLimit}
            usedAttemptsCount={usedAttemptsCount}
            maxAttemptsAllowed={maxAttemptsAllowed}
            nextAttemptNumber={nextAttemptNumber}
          />
        )}

        {view === 'test' && activeVariant && (
          <TestWorkspace
            variant={activeVariant}
            studentName={studentName || 'Учень / Учениця'}
            studentClass={studentClass || '5 клас'}
            answers={answers}
            onChangeAnswers={setAnswers}
            remainingSeconds={remainingSeconds}
            elapsedSeconds={elapsedSeconds}
            attemptNumber={activeAttemptNumber}
            tabSwitchCount={tabSwitchCount}
            awaySeconds={awaySeconds}
            pasteAttemptCount={pasteAttemptCount}
            q1to6OptionOrder={q1to6OptionOrder}
            isSignedIn={Boolean(userProfile)}
            isSubmitted={isSubmitted}
            isSavingCloud={isSavingCloud}
            savedToCloud={savedToCloud}
            cloudError={cloudError}
            gradedResult={gradedResult}
            teacherScoreQ12={viewedTeacherScoreQ12}
            teacherComment={viewedTeacherComment}
            submissionStatus={viewedStatus}
            onConfirmSubmit={() => submitExam(false)}
            onPasteBlocked={handlePasteBlocked}
          />
        )}

        {view === 'teacher' && (
          <TeacherCabinet
            userProfile={userProfile}
            authLoading={authLoading}
            onGoogleSignIn={handleGoogleSignIn}
            submissions={teacherSubmissions}
            loadingGradebook={loadingGradebook}
            gradebookError={gradebookError}
            onNotify={notify}
          />
        )}
      </main>

      {/* Quiet Editorial Footer with CC BY-NC-SA 4.0 License Trigger */}
      <footer className="border-t border-[#E2D9C8] py-5 text-center text-xs text-[#5B6478] no-print">
        <div className="max-w-6xl mx-auto px-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>Діагностувальна робота № 2 · Історичний час і простір · 5 клас НУШ · Опорний рік 2026</span>
          <span aria-hidden="true">·</span>
          <span>CC BY-NC-SA 4.0</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setLicenseModalOpen(true)}
            className="text-[#223A6E] font-medium hover:underline cursor-pointer"
          >
            Ліцензія та умови використання
          </button>
        </div>
      </footer>

      <LicenseModal
        open={licenseModalOpen}
        onClose={() => setLicenseModalOpen(false)}
      />

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#1E2433] text-white px-4 py-3 rounded-xl shadow-lg flex items-start gap-2.5 text-sm no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span className="leading-snug flex-1">{toast}</span>
          <button
            type="button"
            aria-label="Закрити сповіщення"
            onClick={() => setToast(null)}
            className="text-white/60 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
