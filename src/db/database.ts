import Dexie, { type Table } from 'dexie';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_GRADE_SCALE_10,
  DEFAULT_GRADE_SCALE_4,
} from '@/constants/tools';
import type {
  AttendanceRecord,
  AttendanceSubjectStats,
  CategoryBudget,
  Exam,
  Flashcard,
  FlashcardDeck,
  FocusSession,
  MathHistoryEntry,
  QuizAttempt,
  SavedResume,
  SavingsGoal,
  SemesterRecord,
  StudentKitBackup,
  StudyTask,
  Subject,
  TimetableSlot,
  ToolId,
  Transaction,
  UserPreferences,
} from '@/types';
import { computeTwoMonthExpiryISO, isExpiredAt } from '@/utils/backup';

export function createDefaultPreferences(now = new Date()): UserPreferences {
  const nowIso = now.toISOString();
  return {
    id: 'default',
    studentName: '',
    institution: '',
    course: '',
    currentSemester: '',
    gradingSystem: '10-point',
    gradeScale: DEFAULT_GRADE_SCALE_10,
    percentageOffsetRule: 'multiply-9.5',
    defaultAttendanceTarget: 75,
    dailyStudyGoalMinutes: 180,
    availableStudyHoursPerDay: 4,
    focusDurationMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    autoStartNextTimer: false,
    currency: 'INR',
    dateFormat: 'MMM d, yyyy',
    weekStartsOn: 1,
    theme: 'system',
    visualQuality: 'full-3d',
    startupScreen: 'explore',
    browserNotifications: false,
    soundEnabled: false,
    soundVolume: 0.4,
    favoriteTools: ['planner', 'focus', 'attendance', 'cgpa'],
    recentTools: [],
    monthlyBudgetMinor: 1000000, // 10,000.00 INR
    customExpenseCategories: DEFAULT_EXPENSE_CATEGORIES,
    welcomeDismissed: false,
    onboardingCompleted: false,
    syncResumesToCloud: false,
    syncExpensesToCloud: false,
    lastGenuineActiveAt: nowIso,
    guestExpiresAt: computeTwoMonthExpiryISO(nowIso),
    updatedAt: nowIso,
  };
}

export class StudentKitDB extends Dexie {
  preferences!: Table<UserPreferences, string>;
  subjects!: Table<Subject, string>;
  tasks!: Table<StudyTask, string>;
  timetable!: Table<TimetableSlot, string>;
  exams!: Table<Exam, string>;
  focusSessions!: Table<FocusSession, string>;
  attendanceStats!: Table<AttendanceSubjectStats, string>;
  attendanceRecords!: Table<AttendanceRecord, string>;
  semesters!: Table<SemesterRecord, string>;
  decks!: Table<FlashcardDeck, string>;
  flashcards!: Table<Flashcard, string>;
  quizAttempts!: Table<QuizAttempt, string>;
  mathHistory!: Table<MathHistoryEntry, string>;
  resumes!: Table<SavedResume, string>;
  transactions!: Table<Transaction, string>;
  categoryBudgets!: Table<CategoryBudget, string>;
  savingsGoals!: Table<SavingsGoal, string>;

  constructor() {
    super('StudentKitDB');

    this.version(1).stores({
      preferences: 'id',
      subjects: 'id, name',
      tasks: 'id, dueDate, scheduledDate, subjectId, completed, examId',
      timetable: 'id, subjectId, dayOfWeek',
      exams: 'id, subjectId, examDateTime',
      focusSessions: 'id, mode, subjectId, taskId, startedAt, endedAt',
      attendanceStats: 'subjectId',
      attendanceRecords: 'id, subjectId, date, createdAt',
      semesters: 'id, order',
      decks: 'id, subjectId',
      flashcards: 'id, deckId, nextReviewDate',
      quizAttempts: 'id, deckId, subjectId, completedAt',
      mathHistory: 'id, createdAt',
      resumes: 'id, updatedAt',
      transactions: 'id, type, category, date, currency',
      categoryBudgets: 'category',
      savingsGoals: 'id',
    });

    // Version 2: adds guest expiration timestamps & sync opt-ins safely
    this.version(2)
      .stores({
        preferences: 'id',
        subjects: 'id, name',
        tasks: 'id, dueDate, scheduledDate, subjectId, completed, examId',
        timetable: 'id, subjectId, dayOfWeek',
        exams: 'id, subjectId, examDateTime',
        focusSessions: 'id, mode, subjectId, taskId, startedAt, endedAt',
        attendanceStats: 'subjectId',
        attendanceRecords: 'id, subjectId, date, createdAt',
        semesters: 'id, order',
        decks: 'id, subjectId',
        flashcards: 'id, deckId, nextReviewDate',
        quizAttempts: 'id, deckId, subjectId, completedAt',
        mathHistory: 'id, createdAt',
        resumes: 'id, updatedAt',
        transactions: 'id, type, category, date, currency',
        categoryBudgets: 'category',
        savingsGoals: 'id',
      })
      .upgrade(async (tx) => {
        const prefTable = tx.table<UserPreferences, string>('preferences');
        const existing = await prefTable.get('default');
        if (existing) {
          const nowIso = new Date().toISOString();
          await prefTable.put({
            ...createDefaultPreferences(),
            ...existing,
            lastGenuineActiveAt: existing.lastGenuineActiveAt || nowIso,
            guestExpiresAt: existing.guestExpiresAt || computeTwoMonthExpiryISO(nowIso),
          });
        }
      });
  }
}

export const db = new StudentKitDB();

export async function initializeAndCheckGuestExpiration(isAuthenticated: boolean): Promise<{
  preferences: UserPreferences;
  guestDataExpired: boolean;
}> {
  let prefs = await db.preferences.get('default');
  if (!prefs) {
    prefs = createDefaultPreferences();
    await db.preferences.put(prefs);
    return { preferences: prefs, guestDataExpired: false };
  }

  // Only auto-expire local guest workspace when not signed into an active cloud account
  if (!isAuthenticated && prefs.guestExpiresAt && isExpiredAt(prefs.guestExpiresAt)) {
    await clearAllWorkspaceData(false);
    const fresh = createDefaultPreferences();
    fresh.welcomeDismissed = true;
    await db.preferences.put(fresh);
    return { preferences: fresh, guestDataExpired: true };
  }

  // Genuine foreground launch updates local retention window
  const nowIso = new Date().toISOString();
  const updated: UserPreferences = {
    ...createDefaultPreferences(),
    ...prefs,
    lastGenuineActiveAt: nowIso,
    guestExpiresAt: computeTwoMonthExpiryISO(nowIso),
    updatedAt: nowIso,
  };
  await db.preferences.put(updated);
  return { preferences: updated, guestDataExpired: false };
}

export async function updatePreferences(partial: Partial<UserPreferences>): Promise<UserPreferences> {
  const existing = (await db.preferences.get('default')) ?? createDefaultPreferences();
  const nowIso = new Date().toISOString();
  const merged: UserPreferences = {
    ...existing,
    ...partial,
    id: 'default',
    lastGenuineActiveAt: nowIso,
    guestExpiresAt: computeTwoMonthExpiryISO(nowIso),
    updatedAt: nowIso,
  };
  if (partial.gradingSystem && !partial.gradeScale) {
    merged.gradeScale =
      partial.gradingSystem === '4-point' ? DEFAULT_GRADE_SCALE_4 : DEFAULT_GRADE_SCALE_10;
  }
  await db.preferences.put(merged);
  return merged;
}

export async function deleteSubjectSafely(subjectId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.subjects, db.tasks, db.timetable, db.exams, db.attendanceStats, db.attendanceRecords, db.decks],
    async () => {
      await db.subjects.delete(subjectId);
      await db.tasks.where('subjectId').equals(subjectId).modify({ subjectId: undefined });
      await db.timetable.where('subjectId').equals(subjectId).delete();
      await db.exams.where('subjectId').equals(subjectId).modify({ subjectId: undefined });
      await db.attendanceStats.delete(subjectId);
      await db.attendanceRecords.where('subjectId').equals(subjectId).delete();
      await db.decks.where('subjectId').equals(subjectId).modify({ subjectId: undefined });
    },
  );
}

export async function exportAllDataAsBackup(): Promise<StudentKitBackup> {
  const preferences = (await db.preferences.get('default')) ?? createDefaultPreferences();
  return {
    app: 'StudentKit',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    data: {
      preferences,
      subjects: await db.subjects.toArray(),
      tasks: await db.tasks.toArray(),
      timetable: await db.timetable.toArray(),
      exams: await db.exams.toArray(),
      focusSessions: await db.focusSessions.toArray(),
      attendanceStats: await db.attendanceStats.toArray(),
      attendanceRecords: await db.attendanceRecords.toArray(),
      semesters: await db.semesters.toArray(),
      decks: await db.decks.toArray(),
      flashcards: await db.flashcards.toArray(),
      quizAttempts: await db.quizAttempts.toArray(),
      mathHistory: await db.mathHistory.toArray(),
      resumes: await db.resumes.toArray(),
      transactions: await db.transactions.toArray(),
      categoryBudgets: await db.categoryBudgets.toArray(),
      savingsGoals: await db.savingsGoals.toArray(),
    },
  };
}

export async function restoreFromBackup(backup: StudentKitBackup): Promise<void> {
  const d = backup.data;
  const nowIso = new Date().toISOString();
  await db.transaction(
    'rw',
    [
      db.preferences,
      db.subjects,
      db.tasks,
      db.timetable,
      db.exams,
      db.focusSessions,
      db.attendanceStats,
      db.attendanceRecords,
      db.semesters,
      db.decks,
      db.flashcards,
      db.quizAttempts,
      db.mathHistory,
      db.resumes,
      db.transactions,
      db.categoryBudgets,
      db.savingsGoals,
    ],
    async () => {
      await Promise.all([
        db.subjects.clear(),
        db.tasks.clear(),
        db.timetable.clear(),
        db.exams.clear(),
        db.focusSessions.clear(),
        db.attendanceStats.clear(),
        db.attendanceRecords.clear(),
        db.semesters.clear(),
        db.decks.clear(),
        db.flashcards.clear(),
        db.quizAttempts.clear(),
        db.mathHistory.clear(),
        db.resumes.clear(),
        db.transactions.clear(),
        db.categoryBudgets.clear(),
        db.savingsGoals.clear(),
      ]);

      await db.preferences.put({
        ...createDefaultPreferences(),
        ...d.preferences,
        id: 'default',
        lastGenuineActiveAt: nowIso,
        guestExpiresAt: computeTwoMonthExpiryISO(nowIso),
        updatedAt: nowIso,
      });

      if (d.subjects.length) await db.subjects.bulkPut(d.subjects);
      if (d.tasks.length) await db.tasks.bulkPut(d.tasks);
      if (d.timetable?.length) await db.timetable.bulkPut(d.timetable);
      if (d.exams.length) await db.exams.bulkPut(d.exams);
      if (d.focusSessions.length) await db.focusSessions.bulkPut(d.focusSessions);
      if (d.attendanceStats.length) await db.attendanceStats.bulkPut(d.attendanceStats);
      if (d.attendanceRecords?.length) await db.attendanceRecords.bulkPut(d.attendanceRecords);
      if (d.semesters.length) await db.semesters.bulkPut(d.semesters);
      if (d.decks.length) await db.decks.bulkPut(d.decks);
      if (d.flashcards.length) await db.flashcards.bulkPut(d.flashcards);
      if (d.quizAttempts?.length) await db.quizAttempts.bulkPut(d.quizAttempts);
      if (d.mathHistory?.length) await db.mathHistory.bulkPut(d.mathHistory);
      if (d.resumes.length) await db.resumes.bulkPut(d.resumes);
      if (d.transactions.length) await db.transactions.bulkPut(d.transactions);
      if (d.categoryBudgets?.length) await db.categoryBudgets.bulkPut(d.categoryBudgets);
      if (d.savingsGoals?.length) await db.savingsGoals.bulkPut(d.savingsGoals);
    },
  );
}

export async function resetToolData(toolId: ToolId): Promise<void> {
  switch (toolId) {
    case 'planner':
      await db.tasks.clear();
      await db.timetable.clear();
      break;
    case 'exams':
      await db.exams.clear();
      break;
    case 'focus':
      await db.focusSessions.clear();
      break;
    case 'attendance':
      await db.attendanceStats.clear();
      await db.attendanceRecords.clear();
      break;
    case 'cgpa':
      await db.semesters.clear();
      break;
    case 'flashcards':
      await db.decks.clear();
      await db.flashcards.clear();
      await db.quizAttempts.clear();
      break;
    case 'math':
      await db.mathHistory.clear();
      break;
    case 'pdf':
      // PDF files are transient in memory only
      break;
    case 'resume':
      await db.resumes.clear();
      break;
    case 'expenses':
      await db.transactions.clear();
      await db.categoryBudgets.clear();
      await db.savingsGoals.clear();
      break;
  }
}

export async function clearAllWorkspaceData(resetPreferences = true): Promise<void> {
  await Promise.all([
    db.subjects.clear(),
    db.tasks.clear(),
    db.timetable.clear(),
    db.exams.clear(),
    db.focusSessions.clear(),
    db.attendanceStats.clear(),
    db.attendanceRecords.clear(),
    db.semesters.clear(),
    db.decks.clear(),
    db.flashcards.clear(),
    db.quizAttempts.clear(),
    db.mathHistory.clear(),
    db.resumes.clear(),
    db.transactions.clear(),
    db.categoryBudgets.clear(),
    db.savingsGoals.clear(),
  ]);
  if (resetPreferences) {
    await db.preferences.put(createDefaultPreferences());
  }
}
