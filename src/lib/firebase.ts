import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CriterionScore, StudentAnswers, SubmissionRecord } from '../data/variants';

export const BOOTSTRAPPED_TEACHER_EMAIL = 'dvdaydenko@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function describeFirestoreError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const lower = raw.toLowerCase();
  if (lower.includes('permission-denied') || lower.includes('missing or insufficient permissions')) {
    return 'Сервер бази даних відхилив запис (недостатньо прав або ліміт спроб уже використано). Завантаж резервну копію JSON і передай її вчителю.';
  }
  if (lower.includes('unavailable') || lower.includes('network') || lower.includes('offline')) {
    return 'Немає стабільного зв’язку з інтернетом. Натисни «Спробувати здати ще раз» або завантаж резервну копію JSON.';
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota')) {
    return 'Тимчасово перевищено ліміт запитів хмарної бази. Завантаж резервну копію JSON і надішли її вчителю.';
  }
  if (lower.includes('unauthenticated')) {
    return 'Сесія входу Google завершилась. Завантаж резервну копію JSON, щоб не втратити відповіді.';
  }
  return 'Не вдалося надіслати роботу в хмарний журнал. Завантаж резервну копію JSON або збережи PDF і передай учителю.';
}

export async function testFirestoreConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export const MAX_ATTEMPTS_CAP = 5;

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  role: 'student' | 'teacher';
  maxAttempts: number;
}

function normalizeMaxAttempts(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) return 1;
  return Math.min(MAX_ATTEMPTS_CAP, n);
}

export async function ensureUserProfile(user: User): Promise<UserProfileData> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const isBootstrapped =
    Boolean(user.emailVerified) &&
    (user.email ?? '').toLowerCase() === BOOTSTRAPPED_TEACHER_EMAIL.toLowerCase();

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const role: 'student' | 'teacher' =
        isBootstrapped || data.role === 'teacher' ? 'teacher' : 'student';
      return {
        uid: user.uid,
        displayName: String(data.displayName || user.displayName || 'Користувач'),
        email: String(data.email || user.email || ''),
        role,
        maxAttempts: normalizeMaxAttempts(data.maxAttempts),
      };
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Користувач').slice(0, 120);
    const email = (user.email || 'user@example.com').slice(0, 200);
    const role: 'student' | 'teacher' = isBootstrapped ? 'teacher' : 'student';

    await setDoc(ref, {
      uid: user.uid,
      displayName,
      email,
      role,
      maxAttempts: 1,
      createdAt: serverTimestamp(),
    });

    return { uid: user.uid, displayName, email, role, maxAttempts: 1 };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  fallbackEmail: string,
  emailVerified: boolean,
  onData: (profile: UserProfileData) => void
): Unsubscribe {
  const path = `users/${uid}`;
  const isBootstrapped =
    emailVerified &&
    fallbackEmail.toLowerCase() === BOOTSTRAPPED_TEACHER_EMAIL.toLowerCase();

  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data();
      const role: 'student' | 'teacher' =
        isBootstrapped || data.role === 'teacher' ? 'teacher' : 'student';
      onData({
        uid,
        displayName: String(data.displayName || 'Користувач'),
        email: String(data.email || fallbackEmail),
        role,
        maxAttempts: normalizeMaxAttempts(data.maxAttempts),
      });
    },
    (error) => {
      console.error(`Error listening to ${path}:`, error);
    }
  );
}

export async function fetchStudentMaxAttempts(studentUid: string): Promise<number> {
  const path = `users/${studentUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', studentUid));
    if (!snap.exists()) return 1;
    return normalizeMaxAttempts(snap.data().maxAttempts);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function grantStudentRetake(
  studentUid: string,
  highestSubmittedAttempt: number
): Promise<number> {
  const path = `users/${studentUid}`;
  const ref = doc(db, 'users', studentUid);
  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
  if (!snap.exists()) {
    throw new Error('Профіль цього учня ще не створено в базі (учень має хоча б раз увійти через Google).');
  }
  const currentMax = normalizeMaxAttempts(snap.data().maxAttempts);
  const nextMax = Math.min(
    MAX_ATTEMPTS_CAP,
    Math.max(currentMax + 1, highestSubmittedAttempt + 1)
  );
  try {
    await updateDoc(ref, { maxAttempts: nextMax });
    return nextMax;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function buildDeterministicSubmissionId(uid: string, attemptNumber: number): string {
  return `sub_${uid}_a${attemptNumber}`;
}

function toCriterionTuple(raw: unknown): [CriterionScore, CriterionScore, CriterionScore] {
  const arr = Array.isArray(raw) ? raw : [0, 0, 0];
  const norm = (v: unknown): CriterionScore => {
    const n = Number(v);
    if (n === 1) return 1;
    if (n === 0.5) return 0.5;
    return 0;
  };
  return [norm(arr[0]), norm(arr[1]), norm(arr[2])];
}

function parseSubmissionDoc(data: Record<string, unknown>, id: string): SubmissionRecord {
  const toDate = (ts: unknown): Date | null => {
    if (ts instanceof Timestamp) return ts.toDate();
    return null;
  };
  const variantNum = Number(data.variantId);
  const variantId: 1 | 2 | 3 = variantNum === 2 ? 2 : variantNum === 3 ? 3 : 1;

  return {
    id,
    studentUid: String(data.studentUid ?? ''),
    studentName: String(data.studentName ?? 'Учень'),
    studentClass: String(data.studentClass ?? '5 клас'),
    variantId,
    attemptNumber: Math.max(1, Math.min(MAX_ATTEMPTS_CAP, Math.trunc(Number(data.attemptNumber ?? 1)))),
    tabSwitchCount: Math.max(0, Math.min(999, Math.trunc(Number(data.tabSwitchCount ?? 0)))),
    awaySeconds: Math.max(0, Math.min(2400, Math.trunc(Number(data.awaySeconds ?? 0)))),
    pasteAttemptCount: Math.max(0, Math.min(999, Math.trunc(Number(data.pasteAttemptCount ?? 0)))),
    durationSeconds: Number(data.durationSeconds ?? 0),
    autoScore: Number(data.autoScore ?? 0),
    q1to6: Array.isArray(data.q1to6) ? data.q1to6.map(Number) : [-1, -1, -1, -1, -1, -1],
    q7: Array.isArray(data.q7) ? data.q7.map(String) : ['', ''],
    q8: Array.isArray(data.q8) ? data.q8.map(Number) : [0, 1, 2, 3],
    q9: Array.isArray(data.q9) ? data.q9.map(String) : ['', '', ''],
    q10: Array.isArray(data.q10) ? data.q10.map(String) : ['', ''],
    q11: Array.isArray(data.q11) ? data.q11.map(Number) : [],
    questionScores: Array.isArray(data.questionScores) ? data.questionScores.map(Number) : [],
    q12Answer: String(data.q12Answer ?? ''),
    status: data.status === 'graded' ? 'graded' : 'pending_q12',
    q12CriteriaScores: toCriterionTuple(data.q12CriteriaScores),
    q12Score: Number(data.q12Score ?? 0),
    totalScore: Number(data.totalScore ?? data.autoScore ?? 0),
    teacherComment: String(data.teacherComment ?? ''),
    aiFeedback: String(data.aiFeedback ?? ''),
    aiCriteriaScores: toCriterionTuple(data.aiCriteriaScores),
    gradedBy: String(data.gradedBy ?? ''),
    submittedAt: toDate(data.submittedAt),
    gradedAt: toDate(data.gradedAt),
    importedFromBackup: Boolean(data.importedFromBackup),
    importNote: typeof data.importNote === 'string' ? data.importNote : '',
  };
}

export async function saveStudentSubmission(params: {
  studentUid: string;
  studentName: string;
  studentClass: string;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
  durationSeconds: number;
  autoScore: number;
  answers: StudentAnswers;
  questionScores: number[];
}): Promise<string> {
  const safeAttempt = Math.max(1, Math.min(MAX_ATTEMPTS_CAP, Math.trunc(params.attemptNumber)));
  const submissionId = buildDeterministicSubmissionId(params.studentUid, safeAttempt);
  const path = `submissions/${submissionId}`;

  const payload = {
    id: submissionId,
    studentUid: params.studentUid,
    studentName: params.studentName.trim().slice(0, 120) || 'Учень / Учениця',
    studentClass: params.studentClass.trim().slice(0, 30) || '5 клас',
    variantId: params.variantId,
    attemptNumber: safeAttempt,
    tabSwitchCount: Math.max(0, Math.min(999, Math.trunc(params.tabSwitchCount))),
    awaySeconds: Math.max(0, Math.min(2400, Math.round(params.awaySeconds))),
    pasteAttemptCount: Math.max(0, Math.min(999, Math.trunc(params.pasteAttemptCount))),
    durationSeconds: Math.max(0, Math.min(2400, Math.round(params.durationSeconds))),
    autoScore: Math.max(0, Math.min(9, Math.round(params.autoScore * 100) / 100)),
    q1to6: params.answers.q1to6.slice(0, 6).map((n) => Math.trunc(n)),
    q7: [
      (params.answers.q7[0] ?? '').trim().slice(0, 20),
      (params.answers.q7[1] ?? '').trim().slice(0, 20),
    ],
    q8: params.answers.q8.slice(0, 4).map((n) => Math.trunc(n)),
    q9: [
      (params.answers.q9[0] ?? '').slice(0, 4),
      (params.answers.q9[1] ?? '').slice(0, 4),
      (params.answers.q9[2] ?? '').slice(0, 4),
    ],
    q10: [
      (params.answers.q10[0] ?? '').trim().slice(0, 20),
      (params.answers.q10[1] ?? '').trim().slice(0, 20),
    ],
    q11: params.answers.q11.slice(0, 3).map((n) => Math.trunc(n)),
    questionScores: params.questionScores.slice(0, 11).map((n) => Number(n)),
    q12Answer: params.answers.q12.trim().slice(0, 3000),
    status: 'pending_q12' as const,
    q12CriteriaScores: [0, 0, 0],
    q12Score: 0,
    totalScore: Math.max(0, Math.min(9, Math.round(params.autoScore * 100) / 100)),
    teacherComment: '',
    aiFeedback: '',
    aiCriteriaScores: [0, 0, 0],
    gradedBy: '',
    submittedAt: serverTimestamp(),
    gradedAt: null,
    importedFromBackup: false,
    importNote: '',
  };

  try {
    const ref = doc(db, 'submissions', submissionId);
    // Idempotency guard: if submission already exists (e.g., double-click or second tab), return cleanly
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      return submissionId;
    }
    await setDoc(ref, payload);
    return submissionId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function importBackupSubmission(params: {
  submissionId: string;
  studentUid: string;
  studentName: string;
  studentClass: string;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
  durationSeconds: number;
  autoScore: number;
  answers: StudentAnswers;
  questionScores: number[];
  importNote: string;
}): Promise<{ status: 'imported' | 'duplicate'; submissionId: string }> {
  const path = `submissions/${params.submissionId}`;
  const ref = doc(db, 'submissions', params.submissionId);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      return { status: 'duplicate', submissionId: params.submissionId };
    }

    const safeAuto = Math.max(0, Math.min(9, Math.round(params.autoScore * 100) / 100));
    const payload = {
      id: params.submissionId,
      studentUid: params.studentUid,
      studentName: params.studentName.trim().slice(0, 120) || 'Учень / Учениця',
      studentClass: params.studentClass.trim().slice(0, 30) || '5 клас',
      variantId: params.variantId,
      attemptNumber: Math.max(1, Math.min(MAX_ATTEMPTS_CAP, Math.trunc(params.attemptNumber))),
      tabSwitchCount: Math.max(0, Math.min(999, Math.trunc(params.tabSwitchCount))),
      awaySeconds: Math.max(0, Math.min(2400, Math.round(params.awaySeconds))),
      pasteAttemptCount: Math.max(0, Math.min(999, Math.trunc(params.pasteAttemptCount))),
      durationSeconds: Math.max(0, Math.min(2400, Math.round(params.durationSeconds))),
      autoScore: safeAuto,
      q1to6: params.answers.q1to6.slice(0, 6).map((n) => Math.trunc(n)),
      q7: [
        (params.answers.q7[0] ?? '').trim().slice(0, 20),
        (params.answers.q7[1] ?? '').trim().slice(0, 20),
      ],
      q8: params.answers.q8.slice(0, 4).map((n) => Math.trunc(n)),
      q9: [
        (params.answers.q9[0] ?? '').slice(0, 4),
        (params.answers.q9[1] ?? '').slice(0, 4),
        (params.answers.q9[2] ?? '').slice(0, 4),
      ],
      q10: [
        (params.answers.q10[0] ?? '').trim().slice(0, 20),
        (params.answers.q10[1] ?? '').trim().slice(0, 20),
      ],
      q11: params.answers.q11.slice(0, 3).map((n) => Math.trunc(n)),
      questionScores: params.questionScores.slice(0, 11).map((n) => Number(n)),
      q12Answer: params.answers.q12.trim().slice(0, 3000),
      status: 'pending_q12' as const,
      q12CriteriaScores: [0, 0, 0],
      q12Score: 0,
      totalScore: safeAuto,
      teacherComment: '',
      aiFeedback: '',
      aiCriteriaScores: [0, 0, 0],
      gradedBy: '',
      submittedAt: serverTimestamp(),
      gradedAt: null,
      importedFromBackup: true,
      importNote: params.importNote.trim().slice(0, 300),
    };

    await setDoc(ref, payload);
    return { status: 'imported', submissionId: params.submissionId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchStudentSubmissions(studentUid: string): Promise<SubmissionRecord[]> {
  const path = 'submissions';
  try {
    const q = query(
      collection(db, path),
      where('studentUid', '==', studentUid),
      orderBy('submittedAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseSubmissionDoc(d.data() as Record<string, unknown>, d.id));
  } catch (error) {
    // Fallback without orderBy if composite index is still building
    if (error instanceof Error && error.message.toLowerCase().includes('index')) {
      try {
        const fallbackQ = query(
          collection(db, path),
          where('studentUid', '==', studentUid),
          limit(20)
        );
        const snap = await getDocs(fallbackQ);
        return snap.docs
          .map((d) => parseSubmissionDoc(d.data() as Record<string, unknown>, d.id))
          .sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0));
      } catch (fallbackErr) {
        handleFirestoreError(fallbackErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeTeacherSubmissions(
  onData: (records: SubmissionRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'submissions';
  const q = query(collection(db, path), orderBy('submittedAt', 'desc'), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) =>
        parseSubmissionDoc(d.data() as Record<string, unknown>, d.id)
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function updateSubmissionAiSuggestion(
  submissionId: string,
  aiCriteriaScores: [CriterionScore, CriterionScore, CriterionScore],
  aiFeedback: string
): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'submissions', submissionId), {
      aiCriteriaScores,
      aiFeedback: aiFeedback.slice(0, 2000),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveTeacherGrade(params: {
  submissionId: string;
  autoScore: number;
  q12CriteriaScores: [CriterionScore, CriterionScore, CriterionScore];
  teacherComment: string;
  aiFeedback: string;
  aiCriteriaScores: [CriterionScore, CriterionScore, CriterionScore];
  teacherUid: string;
}): Promise<void> {
  const path = `submissions/${params.submissionId}`;
  const q12Score =
    params.q12CriteriaScores[0] + params.q12CriteriaScores[1] + params.q12CriteriaScores[2];
  const totalScore = Math.round((params.autoScore + q12Score) * 100) / 100;

  try {
    await updateDoc(doc(db, 'submissions', params.submissionId), {
      status: 'graded',
      q12CriteriaScores: params.q12CriteriaScores,
      q12Score,
      totalScore: Math.min(12, Math.max(0, totalScore)),
      teacherComment: params.teacherComment.trim().slice(0, 1500),
      aiFeedback: params.aiFeedback.slice(0, 2000),
      aiCriteriaScores: params.aiCriteriaScores,
      gradedBy: params.teacherUid,
      gradedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSubmissionRecord(submissionId: string): Promise<void> {
  const path = `submissions/${submissionId}`;
  try {
    await deleteDoc(doc(db, 'submissions', submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
