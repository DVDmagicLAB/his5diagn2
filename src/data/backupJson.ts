/* © 2026 Автор освітнього проєкту «Історичний хронотоп» (dvdaydenko@gmail.com). Усі права захищено. */
import {
  gradeAnswers,
  VARIANTS,
  type GradedResult,
  type StudentAnswers,
} from './variants';

export interface BackupStudentInfo {
  uid?: string;
  email?: string;
  name: string;
  className: string;
}

export interface BackupIntegrityInfo {
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
}

export interface SubmissionBackupPayload {
  schemaVersion: '1.1' | '1.0';
  app: 'historical-atlas-diag2-grade5';
  exportedAt: string;
  source: 'active_exam' | 'cloud_error_fallback' | 'local_result';
  student: BackupStudentInfo;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  durationSeconds: number;
  answers: StudentAnswers;
  autoSummary: {
    autoScore: number;
    questionScores: number[];
  };
  integrity: BackupIntegrityInfo;
  checksum: string;
}

export interface ParsedBackupResult {
  studentUid: string;
  submissionId: string;
  studentName: string;
  studentClass: string;
  studentEmail?: string;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  durationSeconds: number;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
  answers: StudentAnswers;
  gradedResult: GradedResult;
  checksumValid: boolean;
  exportedAt: string;
}

/** Deterministic FNV-1a 32-bit hex hash (8 chars) for checksum & fallback IDs */
export function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function computeSubmissionChecksum(data: {
  student: BackupStudentInfo;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  durationSeconds: number;
  answers: StudentAnswers;
  integrity: BackupIntegrityInfo;
}): string {
  const canonical = JSON.stringify({
    uid: data.student.uid ?? '',
    name: data.student.name,
    className: data.student.className,
    variantId: data.variantId,
    attemptNumber: data.attemptNumber,
    durationSeconds: data.durationSeconds,
    answers: data.answers,
    integrity: data.integrity,
  });
  return `CHK-${fnv1aHex(canonical).toUpperCase()}`;
}

export function buildBackupJsonPayload(params: {
  studentUid?: string;
  studentEmail?: string;
  studentName: string;
  studentClass: string;
  variantId: 1 | 2 | 3;
  attemptNumber: number;
  durationSeconds: number;
  answers: StudentAnswers;
  tabSwitchCount: number;
  awaySeconds: number;
  pasteAttemptCount: number;
  source: SubmissionBackupPayload['source'];
}): SubmissionBackupPayload {
  const variant = VARIANTS[params.variantId];
  const graded = gradeAnswers(variant, params.answers);

  const student: BackupStudentInfo = {
    ...(params.studentUid ? { uid: params.studentUid } : {}),
    ...(params.studentEmail ? { email: params.studentEmail } : {}),
    name: params.studentName.trim().slice(0, 120) || 'Учень / Учениця',
    className: params.studentClass.trim().slice(0, 30) || '5 клас',
  };

  const integrity: BackupIntegrityInfo = {
    tabSwitchCount: Math.max(0, Math.min(999, Math.trunc(params.tabSwitchCount))),
    awaySeconds: Math.max(0, Math.min(2400, Math.round(params.awaySeconds))),
    pasteAttemptCount: Math.max(0, Math.min(999, Math.trunc(params.pasteAttemptCount))),
  };

  const durationSeconds = Math.max(0, Math.min(2400, Math.round(params.durationSeconds)));
  const attemptNumber = Math.max(1, Math.min(5, Math.trunc(params.attemptNumber)));

  const checksum = computeSubmissionChecksum({
    student,
    variantId: params.variantId,
    attemptNumber,
    durationSeconds,
    answers: params.answers,
    integrity,
  });

  return {
    schemaVersion: '1.1',
    app: 'historical-atlas-diag2-grade5',
    exportedAt: new Date().toISOString(),
    source: params.source,
    student,
    variantId: params.variantId,
    attemptNumber,
    durationSeconds,
    answers: params.answers,
    autoSummary: {
      autoScore: graded.autoScore,
      questionScores: graded.questionScores,
    },
    integrity,
    checksum,
  };
}

function slugifyFilenamePart(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ0-9_-]/g, '')
    .slice(0, 40) || 'student';
}

export function downloadBackupJsonFile(payload: SubmissionBackupPayload): string {
  const datePart = new Date().toISOString().slice(0, 10);
  const cls = slugifyFilenamePart(payload.student.className);
  const name = slugifyFilenamePart(payload.student.name);
  const filename = `rezerv_${cls}_${name}_${datePart}.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;

function sanitizeAnswers(raw: unknown): StudentAnswers {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  const rawQ1to6 = Array.isArray(obj.q1to6) ? obj.q1to6 : [];
  const q1to6: [number, number, number, number, number, number] = [0, 1, 2, 3, 4, 5].map((i) => {
    const n = Number(rawQ1to6[i]);
    return Number.isInteger(n) && n >= -1 && n <= 3 ? n : -1;
  }) as [number, number, number, number, number, number];

  const rawQ7 = Array.isArray(obj.q7) ? obj.q7 : [];
  const q7: [string, string] = [
    String(rawQ7[0] ?? '').slice(0, 20),
    String(rawQ7[1] ?? '').slice(0, 20),
  ];

  const rawQ8 = Array.isArray(obj.q8) ? obj.q8 : [];
  const validQ8 =
    rawQ8.length === 4 &&
    [0, 1, 2, 3].every((v) => rawQ8.map(Number).includes(v));
  const q8: [number, number, number, number] = validQ8
    ? (rawQ8.map(Number) as [number, number, number, number])
    : [0, 1, 2, 3];

  const q8Interacted = Boolean(obj.q8Interacted);

  const rawQ9 = Array.isArray(obj.q9) ? obj.q9 : [];
  const allowedQ9 = new Set(['', 'А', 'Б', 'В', 'Г']);
  const q9: [string, string, string] = [0, 1, 2].map((i) => {
    const val = String(rawQ9[i] ?? '').trim();
    return allowedQ9.has(val) ? val : '';
  }) as [string, string, string];

  const rawQ10 = Array.isArray(obj.q10) ? obj.q10 : [];
  const q10: [string, string] = [
    String(rawQ10[0] ?? '').slice(0, 20),
    String(rawQ10[1] ?? '').slice(0, 20),
  ];

  const rawQ11 = Array.isArray(obj.q11) ? obj.q11 : [];
  const q11 = Array.from(
    new Set(
      rawQ11
        .map(Number)
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 4)
    )
  )
    .sort((a, b) => a - b)
    .slice(0, 3);

  const q12 = String(obj.q12 ?? '').slice(0, 3000);

  return { q1to6, q7, q8, q8Interacted, q9, q10, q11, q12 };
}

export function parseAndValidateBackupJson(rawText: string): ParsedBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Файл не є коректним JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Невірна структура резервного файлу.');
  }

  const doc = parsed as Record<string, unknown>;
  const variantNum = Number(doc.variantId);
  if (variantNum !== 1 && variantNum !== 2 && variantNum !== 3) {
    throw new Error('У файлі відсутній або некоректний номер варіанта (1–3).');
  }
  const variantId = variantNum as 1 | 2 | 3;

  const studentObj = (doc.student && typeof doc.student === 'object'
    ? doc.student
    : {}) as Record<string, unknown>;

  const studentName = String(studentObj.name ?? doc.studentName ?? '').trim().slice(0, 120);
  const studentClass = String(studentObj.className ?? studentObj.school ?? doc.studentClass ?? '5 клас')
    .trim()
    .slice(0, 30);

  if (!studentName) {
    throw new Error('У файлі не вказано прізвище та ім’я учня.');
  }

  const rawUid = typeof studentObj.uid === 'string' ? studentObj.uid.trim() : '';
  const studentEmail = typeof studentObj.email === 'string' ? studentObj.email.trim() : undefined;

  const attemptNumber = Math.max(1, Math.min(5, Math.trunc(Number(doc.attemptNumber ?? 1)) || 1));
  const durationSeconds = Math.max(0, Math.min(2400, Math.round(Number(doc.durationSeconds ?? 0)) || 0));

  const integrityObj = (doc.integrity && typeof doc.integrity === 'object'
    ? doc.integrity
    : {}) as Record<string, unknown>;
  const tabSwitchCount = Math.max(
    0,
    Math.min(999, Math.trunc(Number(integrityObj.tabSwitchCount ?? doc.tabSwitchCount ?? 0)) || 0)
  );
  const awaySeconds = Math.max(
    0,
    Math.min(2400, Math.round(Number(integrityObj.awaySeconds ?? doc.awaySeconds ?? 0)) || 0)
  );
  const pasteAttemptCount = Math.max(
    0,
    Math.min(999, Math.trunc(Number(integrityObj.pasteAttemptCount ?? doc.pasteAttemptCount ?? 0)) || 0)
  );

  if (!doc.answers || typeof doc.answers !== 'object') {
    throw new Error('У файлі відсутній блок відповідей учня.');
  }

  const answers = sanitizeAnswers(doc.answers);
  const variant = VARIANTS[variantId];
  // Independent recalculation of auto-scores (never blindly trust file's autoSummary)
  const gradedResult = gradeAnswers(variant, answers);

  const expectedChecksum = computeSubmissionChecksum({
    student: {
      ...(rawUid ? { uid: rawUid } : {}),
      ...(studentEmail ? { email: studentEmail } : {}),
      name: studentName,
      className: studentClass,
    },
    variantId,
    attemptNumber,
    durationSeconds,
    answers,
    integrity: { tabSwitchCount, awaySeconds, pasteAttemptCount },
  });

  const providedChecksum = typeof doc.checksum === 'string' ? doc.checksum.trim() : '';
  const checksumValid = Boolean(providedChecksum) && providedChecksum === expectedChecksum;

  const exportedAt =
    typeof doc.exportedAt === 'string' && doc.exportedAt.trim()
      ? doc.exportedAt.trim()
      : new Date().toISOString();

  // Preserve real student UID if present so student sees final grade in their account;
  // otherwise derive deterministic backup_<hash> ID to prevent duplicate imports
  const hasRealUid = Boolean(rawUid) && VALID_ID_RE.test(rawUid);
  const deterministicFingerprint = fnv1aHex(
    `${studentName.toLowerCase()}|${studentClass.toLowerCase()}|${variantId}|${attemptNumber}|${exportedAt.slice(0, 10)}`
  );
  const studentUid = hasRealUid ? rawUid : `backup_${deterministicFingerprint}`;
  const submissionId = hasRealUid
    ? `sub_${rawUid}_a${attemptNumber}`
    : `backup_${deterministicFingerprint}_a${attemptNumber}`;

  return {
    studentUid,
    submissionId,
    studentName,
    studentClass,
    studentEmail,
    variantId,
    attemptNumber,
    durationSeconds,
    tabSwitchCount,
    awaySeconds,
    pasteAttemptCount,
    answers,
    gradedResult,
    checksumValid,
    exportedAt,
  };
}
