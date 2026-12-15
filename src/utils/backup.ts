import type { StudentKitBackup } from '@/types';

/**
 * Adds exact calendar months in UTC, clamping month-end dates properly
 * (e.g., Dec 31 + 2 months -> Feb 28 or Feb 29 in leap years; Jan 31 + 1 month -> Feb 28/29).
 */
export function addCalendarMonthsUTC(dateInput: Date | string, months: number): Date {
  const src = typeof dateInput === 'string' ? new Date(dateInput) : new Date(dateInput.getTime());
  const year = src.getUTCFullYear();
  const month = src.getUTCMonth();
  const day = src.getUTCDate();
  const hours = src.getUTCHours();
  const minutes = src.getUTCMinutes();
  const seconds = src.getUTCSeconds();
  const ms = src.getUTCMilliseconds();

  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;

  // Last day of targetMonth in UTC: day 0 of the following month
  const maxDayInTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDayInTargetMonth);

  return new Date(Date.UTC(targetYear, normalizedMonth, clampedDay, hours, minutes, seconds, ms));
}

export function computeTwoMonthExpiryISO(lastActiveIso: string): string {
  return addCalendarMonthsUTC(lastActiveIso, 2).toISOString();
}

export function isExpiredAt(expiresAtIso: string, now = new Date()): boolean {
  const expMs = new Date(expiresAtIso).getTime();
  if (!Number.isFinite(expMs)) return false;
  return now.getTime() >= expMs;
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  backup?: StudentKitBackup;
  summary?: {
    subjects: number;
    tasks: number;
    exams: number;
    semesters: number;
    decks: number;
    resumes: number;
    transactions: number;
  };
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file is not a valid JSON object.' };
  }
  const candidate = raw as Partial<StudentKitBackup>;
  if (candidate.app !== 'StudentKit') {
    return { valid: false, error: 'This JSON file is not a StudentKit backup.' };
  }
  if (typeof candidate.schemaVersion !== 'number' || !candidate.data || typeof candidate.data !== 'object') {
    return { valid: false, error: 'Backup file is missing required schema metadata or data.' };
  }

  const d = candidate.data;
  const requiredArrays = [
    'subjects',
    'tasks',
    'exams',
    'focusSessions',
    'attendanceStats',
    'semesters',
    'decks',
    'flashcards',
    'resumes',
    'transactions',
  ] as const;

  for (const key of requiredArrays) {
    if (!Array.isArray(d[key])) {
      return { valid: false, error: `Backup validation failed: "${key}" must be an array.` };
    }
  }

  if (!d.preferences || typeof d.preferences !== 'object') {
    return { valid: false, error: 'Backup validation failed: missing preferences.' };
  }

  return {
    valid: true,
    backup: candidate as StudentKitBackup,
    summary: {
      subjects: d.subjects.length,
      tasks: d.tasks.length,
      exams: d.exams.length,
      semesters: d.semesters.length,
      decks: d.decks.length,
      resumes: d.resumes.length,
      transactions: d.transactions.length,
    },
  };
}

export function downloadTextFile(filename: string, content: string, mimeType = 'application/json') {
  const blob = new Blob([content], { type: mimeType });
  downloadBlobFile(filename, blob);
}

export function downloadBlobFile(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadPdfBytes(filename: string, bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlobFile(filename, new Blob([copy.buffer], { type: 'application/pdf' }));
}
