/* © 2026 Автор освітнього проєкту «Історичний хронотоп» (dvdaydenko@gmail.com). Усі права захищено. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { CheckCircle2, LogIn, LogOut, Moon, Sun, X } from 'lucide-react';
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
  buildBackupJsonPayload,
  downloadBackupJsonFile,
  type SubmissionBackupPayload,
} from './data/backupJson';
import { LICENSE_INFO } from './data/licenseInfo';
import {
  auth,
  describeFirestoreError,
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
import { TestWorkspace, type ExamFontSize } from './components/TestWorkspace';
import { TeacherCabinet } from './components/TeacherCabinet';
import { LicenseModal } from './components/LicenseModal';

type AppView = 'start' | 'test' | 'teacher';
type ThemeMode = 'light' | 'dark';

interface StoredDraft {
  ownerKey?: string;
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

interface StoredGuestResult {
  studentName: string;
  studentClass: string;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  durationSeconds: number;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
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
const LOCAL_GUEST_RESULT_KEY = 'hist_diag2_local_guest_result_v1';
const THEME_STORAGE_KEY = 'hist_diag2_theme_v2';
const FONT_SIZE_STORAGE_KEY = 'hist_diag2_exam_fontsize_v2';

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

function readStoredGuestResult(): StoredGuestResult | null {
  try {
    const raw = localStorage.getItem(LOCAL_GUEST_RESULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredGuestResult;
    if (!parsed || ![1, 2, 3].includes(parsed.variantId) || !parsed.answers) {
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

  // Dual Theme (Light Educational default / Dark Graphite-Gold)
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // Adaptive Exam Sheet Font Size (А- / А / А+)
  const [examFontSize, setExamFontSize] = useState<ExamFontSize>(() => {
    try {
      const saved = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
      if (saved === 'sm' || saved === 'md' || saved === 'lg') return saved;
      return 'md';
    } catch {
      return 'md';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, examFontSize);
    } catch {
      // Ignore
    }
  }, [examFontSize]);

  // Auth & Firebase State
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(null);
  const [mySubmissions, setMySubmissions] = useState<SubmissionRecord[]>([]);
  const [loadingMySubs, setLoadingMySubs] = useState(false);

  // Role-based Teacher Cabinet hiding (visible before sign-in so teacher can log in; hidden for signed-in students)
  const canAccessTeacherTab = !userProfile || userProfile.role === 'teacher';

  useEffect(() => {
    if (view === 'teacher' && !canAccessTeacherTab) {
      setView('start');
    }
  }, [view, canAccessTeacherTab]);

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
  const [localGuestResult, setLocalGuestResult] = useState<StoredGuestResult | null>(() =>
    readStoredGuestResult()
  );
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
  const submittingLockRef = useRef<boolean>(false);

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

  // Auth readiness listener + live user profile subscription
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

  // Silent tab-switch & away-time detector active ONLY during an unsubmitted exam
  useEffect(() => {
    if (view !== 'test' || isSubmitted || !startedAt) {
      awayStartedAtRef.current = null;
      return;
    }

    const recordLeave = () => {
      const now = Date.now();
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
      ownerKey: userProfile?.uid || 'guest',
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
    userProfile?.uid,
    studentName,
    studentClass,
    tabSwitchCount,
    awaySeconds,
    pasteAttemptCount,
    q1to6OptionOrder,
    answers,
  ]);

  // Download signed JSON backup at any time (active exam, cloud error fallback, or local result)
  const handleDownloadBackupJson = useCallback(
    (source: SubmissionBackupPayload['source']) => {
      if (!activeVariantId) return;
      const currentElapsed = isSubmitted
        ? elapsedSeconds
        : startedAt
          ? Math.min(EXAM_DURATION_SECONDS, Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))
          : 0;

      const payload = buildBackupJsonPayload({
        studentUid: userProfile?.uid,
        studentEmail: userProfile?.email,
        studentName: studentName.trim() || userProfile?.displayName || 'Учень / Учениця',
        studentClass: studentClass.trim() || '5 клас',
        variantId: activeVariantId,
        attemptNumber: activeAttemptNumber,
        durationSeconds: currentElapsed,
        answers,
        tabSwitchCount: tabSwitchCountRef.current,
        awaySeconds: awaySecondsRef.current,
        pasteAttemptCount: pasteAttemptCountRef.current,
        source,
      });

      const filename = downloadBackupJsonFile(payload);
      notify(`Резервну копію збережено: ${filename}`);
    },
    [
      activeVariantId,
      isSubmitted,
      elapsedSeconds,
      startedAt,
      userProfile,
      studentName,
      studentClass,
      activeAttemptNumber,
      answers,
      notify,
    ]
  );

  // Submission handler (used both manually and on timer expiration)
  const submitExam = useCallback(
    async (triggeredByTimeout = false) => {
      if (!activeVariantId || isSubmitted || submittingLockRef.current) return;
      submittingLockRef.current = true;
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
          const guestSnapshot: StoredGuestResult = {
            studentName: studentName.trim() || 'Учень / Учениця',
            studentClass: studentClass.trim() || '5 клас',
            variantId: activeVariantId,
            attemptNumber: activeAttemptNumber,
            durationSeconds: usedSec,
            tabSwitchCount: finalTabSwitches,
            awaySeconds: finalAwaySec,
            pasteAttemptCount: pasteAttemptCountRef.current,
            q1to6OptionOrder,
            answers,
          };
          localStorage.setItem(LOCAL_COMPLETED_KEY, 'true');
          localStorage.setItem(LOCAL_GUEST_RESULT_KEY, JSON.stringify(guestSnapshot));
          setLocalCompletedOnce(true);
          setLocalGuestResult(guestSnapshot);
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
          setCloudError(describeFirestoreError(err));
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
      q1to6OptionOrder,
      refreshMySubmissions,
    ]
  );

  // Retry cloud submission without losing any answers
  const handleRetryCloudSubmit = useCallback(async () => {
    if (!userProfile?.uid || !activeVariantId || !gradedResult || !isSubmitted || savedToCloud) {
      return;
    }
    setIsSavingCloud(true);
    setCloudError(null);
    try {
      await saveStudentSubmission({
        studentUid: userProfile.uid,
        studentName: studentName.trim() || userProfile.displayName,
        studentClass: studentClass.trim() || '5 клас',
        variantId: activeVariantId,
        attemptNumber: activeAttemptNumber,
        tabSwitchCount: tabSwitchCountRef.current,
        awaySeconds: awaySecondsRef.current,
        pasteAttemptCount: pasteAttemptCountRef.current,
        durationSeconds: elapsedSeconds,
        autoScore: gradedResult.autoScore,
        answers,
        questionScores: gradedResult.questionScores,
      });
      setSavedToCloud(true);
      refreshMySubmissions(userProfile.uid);
      notify('Роботу успішно надіслано до хмарного журналу!');
    } catch (err) {
      console.error('Retry save failed:', err);
      setCloudError(describeFirestoreError(err));
    } finally {
      setIsSavingCloud(false);
    }
  }, [
    userProfile,
    activeVariantId,
    gradedResult,
    isSubmitted,
    savedToCloud,
    studentName,
    studentClass,
    activeAttemptNumber,
    elapsedSeconds,
    answers,
    refreshMySubmissions,
    notify,
  ]);

  // Uninterrupted 40-minute countdown timer (strict, NO pause)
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
      submittingLockRef.current = false;
      awayStartedAtRef.current = null;
      tabSwitchCountRef.current = 0;
      awaySecondsRef.current = 0;
      pasteAttemptCountRef.current = 0;
      setActiveVariantId(null);
      setStartedAt(null);
      setRemainingSeconds(EXAM_DURATION_SECONDS);
      setElapsedSeconds(0);
      setTabSwitchCount(0);
      setAwaySeconds(0);
      setPasteAttemptCount(0);
      setAnswers(createEmptyAnswers());
      setIsSubmitted(false);
      setGradedResult(null);
      setSavedToCloud(false);
      setCloudError(null);
      setViewedStatus(undefined);
      setViewedTeacherScoreQ12(undefined);
      setViewedTeacherComment(undefined);
      setStudentName('');
      setView('start');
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
    submittingLockRef.current = false;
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

  // Resume unfinished draft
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
    submittingLockRef.current = false;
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
      q8Interacted:
        (sub.questionScores[7] ?? 0) > 0 || !sub.q8.every((val, idx) => val === idx),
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

  // Reopen locally completed guest result (read-only) so PDF/JSON can still be exported after refresh
  const handleViewLocalGuestResult = () => {
    const snapshot = localGuestResult ?? readStoredGuestResult();
    if (!snapshot) return;
    const variant = VARIANTS[snapshot.variantId];
    const result = gradeAnswers(variant, snapshot.answers);
    const restoredOptionOrder = isValidOptionOrderMatrix(snapshot.q1to6OptionOrder)
      ? snapshot.q1to6OptionOrder
      : DEFAULT_Q1TO6_OPTION_ORDER.map((row) => [...row]);

    setStudentName(snapshot.studentName);
    setStudentClass(snapshot.studentClass);
    setActiveVariantId(snapshot.variantId);
    setActiveAttemptNumber(snapshot.attemptNumber);
    setStartedAt(null);
    setElapsedSeconds(snapshot.durationSeconds);
    setTabSwitchCount(snapshot.tabSwitchCount);
    setAwaySeconds(snapshot.awaySeconds);
    setPasteAttemptCount(snapshot.pasteAttemptCount);
    tabSwitchCountRef.current = snapshot.tabSwitchCount;
    awaySecondsRef.current = snapshot.awaySeconds;
    pasteAttemptCountRef.current = snapshot.pasteAttemptCount;
    setQ1to6OptionOrder(restoredOptionOrder);
    setAnswers(snapshot.answers);
    setIsSubmitted(true);
    setGradedResult(result);
    setSavedToCloud(false);
    setCloudError(null);
    setViewedStatus('pending_q12');
    setViewedTeacherScoreQ12(undefined);
    setViewedTeacherComment(undefined);
    setView('test');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentOwnerKey = userProfile?.uid || 'guest';

  const activeDraftSummary: ActiveDraftSummary | null = useMemo(() => {
    if (!draftSnapshot || isLockedByAttemptLimit) return null;
    if (draftSnapshot.ownerKey && draftSnapshot.ownerKey !== currentOwnerKey) {
      return null;
    }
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
  }, [draftSnapshot, isLockedByAttemptLimit, currentOwnerKey]);

  const activeVariant = activeVariantId ? VARIANTS[activeVariantId] : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-[#0F172A] dark:bg-[#0E1116] dark:text-[#F3F4F6] transition-colors">
      {/* Strict 3-Zone Top Bar Contract (single row, role-based hiding of Teacher Cabinet) */}
      <header className="bg-white dark:bg-[#161B22] border-b border-[#E2E8F0] dark:border-[#2B3440] no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('start')}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#4338CA] dark:text-[#E0A83B] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85 transition-opacity"
          >
            Історичний атлас
          </button>

          {/* Zone 2: Clean Single-Line Role-Aware Navigation */}
          <nav className="flex items-center gap-5 sm:gap-6 text-sm font-semibold">
            <button
              type="button"
              onClick={() => setView('start')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                view === 'start'
                  ? 'border-[#4338CA] text-[#4338CA] dark:border-[#E0A83B] dark:text-[#E0A83B]'
                  : 'border-transparent text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
              }`}
            >
              Діагностика учня
            </button>

            {activeVariant && (
              <button
                type="button"
                onClick={() => setView('test')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  view === 'test'
                    ? 'border-[#4338CA] text-[#4338CA] dark:border-[#E0A83B] dark:text-[#E0A83B]'
                    : 'border-transparent text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                }`}
              >
                {isSubmitted ? 'Результат' : 'Поточна робота'}
              </button>
            )}

            {canAccessTeacherTab && (
              <button
                type="button"
                onClick={() => setView('teacher')}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  view === 'teacher'
                    ? 'border-[#4338CA] text-[#4338CA] dark:border-[#E0A83B] dark:text-[#E0A83B]'
                    : 'border-transparent text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
                }`}
              >
                Панель вчителя
              </button>
            )}
          </nav>

          {/* Zone 3: 1 Primary Auth Action */}
          <div className="shrink-0">
            {userProfile ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F3F4F6] bg-[#F8FAFC] dark:bg-[#1C232D] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg hover:bg-[#EEF2FF] dark:hover:bg-[#252E3B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white dark:text-[#0E1116] bg-[#4338CA] dark:bg-[#E0A83B] rounded-lg hover:bg-[#3730A3] dark:hover:bg-[#F0B94E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Увійти
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Compact Utility Strip Below Header: Context + Light/Dark Theme Switcher */}
      <div className="bg-[#F8FAFC] dark:bg-[#12161D] border-b border-[#E2E8F0] dark:border-[#2B3440] no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-4 text-xs">
          <span className="text-[#475569] dark:text-[#9CA3AF] truncate">
            5 клас НУШ · Діагностувальна робота № 2 · 40 хвилин · 1 спроба
          </span>

          <div
            role="group"
            aria-label="Перемикач теми оформлення"
            className="inline-flex items-center p-0.5 bg-white dark:bg-[#161B22] border border-[#E2E8F0] dark:border-[#2B3440] rounded-lg shrink-0"
          >
            <button
              type="button"
              onClick={() => setTheme('light')}
              aria-pressed={theme === 'light'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-[#EEF2FF] text-[#4338CA]'
                  : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Світла</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              aria-pressed={theme === 'dark'}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#1C232D] text-[#E0A83B]'
                  : 'text-[#475569] dark:text-[#9CA3AF] hover:text-[#0F172A] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Темна</span>
            </button>
          </div>
        </div>
      </div>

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
            hasLocalGuestResult={Boolean(!userProfile && localGuestResult)}
            onViewLocalGuestResult={handleViewLocalGuestResult}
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
            examFontSize={examFontSize}
            onChangeExamFontSize={setExamFontSize}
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
            onRetryCloudSubmit={handleRetryCloudSubmit}
            onDownloadBackupJson={handleDownloadBackupJson}
            onPasteBlocked={handlePasteBlocked}
          />
        )}

        {view === 'teacher' && canAccessTeacherTab && (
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

      {/* Quiet Editorial Footer with All Rights Reserved Notice */}
      <footer className="border-t border-[#E2E8F0] dark:border-[#2B3440] bg-white/70 dark:bg-[#161B22]/80 py-5 text-center text-xs text-[#475569] dark:text-[#9CA3AF] no-print">
        <div className="max-w-6xl mx-auto px-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <span>{LICENSE_INFO.shortFooterNotice}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setLicenseModalOpen(true)}
            className="text-[#4338CA] dark:text-[#E0A83B] font-semibold hover:underline cursor-pointer"
          >
            Умови та авторське право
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
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0F172A] dark:bg-[#1C232D] text-white border border-[#2B3440] px-4 py-3 rounded-xl shadow-lg flex items-start gap-2.5 text-sm no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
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
