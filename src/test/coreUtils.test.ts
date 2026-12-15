import { describe, expect, it } from 'vitest';
import { calculateAttendanceStats, simulateAttendanceWhatIf } from '@/utils/attendance';
import { calculateCGPA, calculateGPA, calculateRequiredFutureGPA } from '@/utils/gpa';
import { convertUnit, evaluateExpression } from '@/utils/mathParser';
import { exportTransactionsToCSV, summarizeExpenses, toMinorUnits } from '@/utils/finance';
import { generateRevisionPlan, getExamCountdownParts, scheduleStudyTasks } from '@/utils/scheduler';
import { calculateStudyStreak, computeRemainingSeconds } from '@/utils/timer';
import { parseCSVDeck, parseStructuredNotes, scoreQuiz, sm2Schedule } from '@/utils/quiz';
import { addCalendarMonthsUTC, isExpiredAt, validateBackupPayload } from '@/utils/backup';
import type { ActiveTimerState, Exam, Flashcard, SemesterRecord, StudyTask } from '@/types';

describe('Attendance Calculator Formulas', () => {
  it('handles 18/25 at 75% target -> needs 3 more attended classes', () => {
    const res = calculateAttendanceStats(18, 25, 75);
    expect(res.classesNeeded).toBe(3);
    expect(res.safeToMiss).toBe(0);
    expect(res.currentPercent).toBe(72);
  });

  it('handles 24/30 at 75% target -> can safely miss 2 classes', () => {
    const res = calculateAttendanceStats(24, 30, 75);
    expect(res.safeToMiss).toBe(2);
    expect(res.classesNeeded).toBe(0);
    expect(res.currentPercent).toBe(80);
  });

  it('handles zero classes, 100% target, and clamped inputs safely', () => {
    expect(calculateAttendanceStats(0, 0, 75).status).toBe('empty');
    expect(calculateAttendanceStats(10, 10, 100).safeToMiss).toBe(0);
    expect(calculateAttendanceStats(9, 10, 100).impossibleTarget).toBe(true);
    expect(calculateAttendanceStats(50, 20, 75).present).toBe(20);
    expect(simulateAttendanceWhatIf(18, 25, 3, 0, 75).currentPercent).toBe(75);
  });
});

describe('GPA & CGPA Calculations', () => {
  it('computes 3 credits @ 8 + 1 credit @ 10 = 8.50', () => {
    const res = calculateGPA([
      { id: '1', name: 'Math', credits: 3, gradePoints: 8 },
      { id: '2', name: 'Lab', credits: 1, gradePoints: 10 },
    ]);
    expect(res.gpa).toBeCloseTo(8.5, 2);
    expect(res.totalCredits).toBe(4);
  });

  it('computes cumulative CGPA by total credit weights, not average of SGPAs', () => {
    const sems: SemesterRecord[] = [
      {
        id: 's1',
        name: 'Sem 1',
        order: 1,
        createdAt: '',
        courses: [{ id: 'a', name: 'A', credits: 10, gradePoints: 8 }],
      },
      {
        id: 's2',
        name: 'Sem 2',
        order: 2,
        createdAt: '',
        courses: [{ id: 'b', name: 'B', credits: 20, gradePoints: 9.5 }],
      },
    ];
    // (80 + 190) / 30 = 9.0 (simple average of 8 and 9.5 would be 8.75)
    expect(calculateCGPA(sems).gpa).toBeCloseTo(9.0, 2);
  });

  it('detects impossible target CGPA accurately', () => {
    const pred = calculateRequiredFutureGPA(140, 20, 10, 9.5, 10);
    // Needs 9.5 * 30 = 285 -> 145 needed over 10 credits -> 14.5 > 10
    expect(pred.feasible).toBe(false);
    expect(pred.maxPossibleCgpa).toBeCloseTo(8.0, 2);
  });
});

describe('Math Toolkit & Unit Conversions', () => {
  it('evaluates required expressions safely', () => {
    expect(evaluateExpression('2 + 3 * 4', 'deg')).toMatchObject({ ok: true, value: 14 });
    expect(evaluateExpression('(2 + 3) * 4', 'deg')).toMatchObject({ ok: true, value: 20 });
    expect(evaluateExpression('sin(30)', 'deg')).toMatchObject({ ok: true, value: 0.5 });
    expect(evaluateExpression('1 / 0', 'deg').ok).toBe(false);
  });

  it('converts temperature and storage units accurately', () => {
    expect(convertUnit(0, 'temperature', 'c', 'f')).toBe(32);
    expect(convertUnit(1, 'storage', 'gb', 'mb')).toBe(1024);
  });
});

describe('Expense Tracker & Minor-Unit Finance', () => {
  it('computes totals without floating-point drift and exports CSV', () => {
    const txs = [
      {
        id: '1',
        type: 'income' as const,
        amountMinor: toMinorUnits(5000, 'INR'),
        currency: 'INR',
        category: 'Income',
        note: 'Allowance',
        date: '2026-12-01',
        recurring: false,
        createdAt: '',
      },
      {
        id: '2',
        type: 'expense' as const,
        amountMinor: toMinorUnits(125.5, 'INR'),
        currency: 'INR',
        category: 'Food',
        note: 'Lunch',
        date: '2026-12-02',
        recurring: false,
        createdAt: '',
      },
      {
        id: '3',
        type: 'expense' as const,
        amountMinor: toMinorUnits(74.5, 'INR'),
        currency: 'INR',
        category: 'Books',
        note: 'Notebook',
        date: '2026-12-03',
        recurring: false,
        createdAt: '',
      },
    ];
    const sum = summarizeExpenses(txs, 'INR', toMinorUnits(1000, 'INR'), [], '2026-12');
    expect(sum.totalIncomeMinor).toBe(500000);
    expect(sum.totalExpenseMinor).toBe(20000);
    expect(sum.remainingBudgetMinor).toBe(80000);
    expect(exportTransactionsToCSV(txs)).toContain('Lunch');
  });
});

describe('Scheduler, Exam Countdown, Timer & Quiz', () => {
  it('schedules tasks and warns when capacity is exceeded', () => {
    const tasks: StudyTask[] = [
      {
        id: 't1',
        title: 'Task 1',
        priority: 'high',
        dueDate: '2026-12-16',
        estimatedMinutes: 180,
        completed: false,
        recurrence: 'none',
        subtasks: [],
        createdAt: '',
        updatedAt: '',
      },
    ];
    const res = scheduleStudyTasks(tasks, [], 120, new Date('2026-12-16T08:00:00Z'));
    expect(res.insufficientTimeWarning).not.toBeNull();
  });

  it('generates exam revision plan prioritizing hard unfinished topics', () => {
    const exam: Exam = {
      id: 'ex1',
      name: 'Algorithms',
      examDateTime: new Date(Date.now() + 5 * 86400000).toISOString(),
      importance: 'high',
      dailyStudyGoalMinutes: 120,
      topics: [
        { id: 'a', title: 'Arrays', difficulty: 'easy', completed: false, estimatedHours: 1 },
        { id: 'b', title: 'Dynamic Programming', difficulty: 'hard', completed: false, estimatedHours: 2 },
      ],
      createdAt: '',
      updatedAt: '',
    };
    const plan = generateRevisionPlan({
      exam,
      availableHoursPerDay: 3,
      preferredDaysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      currentPrepPercent: 10,
    });
    expect(plan.items[0].title).toContain('Dynamic Programming');
    expect(getExamCountdownParts(exam.examDateTime).isPast).toBe(false);
  });

  it('computes timestamp-based timer remaining seconds and streaks accurately', () => {
    const state: ActiveTimerState = {
      mode: 'focus',
      durationSeconds: 1500,
      startedAtMs: 100_000,
      accumulatedElapsedMs: 10_000,
      running: true,
      sessionToken: 'tok',
    };
    // 10s prior + 20s running = 30s elapsed -> 1470s remaining
    expect(computeRemainingSeconds(state, 120_000)).toBe(1470);
    expect(
      calculateStudyStreak(
        [
          {
            id: 's1',
            mode: 'focus',
            durationMinutes: 25,
            completedMinutes: 25,
            startedAt: '2026-12-15T10:00:00Z',
            endedAt: '2026-12-15T10:25:00Z',
            completed: true,
          },
          {
            id: 's2',
            mode: 'focus',
            durationMinutes: 25,
            completedMinutes: 25,
            startedAt: '2026-12-14T10:00:00Z',
            endedAt: '2026-12-14T10:25:00Z',
            completed: true,
          },
        ],
        [],
        new Date('2026-12-15T12:00:00Z'),
      ),
    ).toBe(2);
  });

  it('parses structured notes, CSV, SM-2 repetition, and scores quizzes', () => {
    const notes = parseStructuredNotes(
      'Photosynthesis :: Light energy to chemical energy\nMitosis :: Identical daughter cells\nMeiosis :: Gamete division\nOsmosis :: Water diffusion',
      true,
    );
    expect(notes).toHaveLength(4);
    expect(notes.some((n) => n.type === 'mcq' && (n.options?.length ?? 0) === 4)).toBe(true);

    const csv = parseCSVDeck('Front,Back,Type\n"ATP","Cellular energy","flashcard"');
    expect(csv[0]).toMatchObject({ front: 'ATP', back: 'Cellular energy' });

    const card: Flashcard = {
      id: 'c1',
      deckId: 'd1',
      front: 'Q',
      back: 'A',
      type: 'flashcard',
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      nextReviewDate: '2026-12-15',
      difficultyScore: 2,
    };
    const next = sm2Schedule(card, 4, new Date('2026-12-15T00:00:00Z'));
    expect(next.intervalDays).toBe(1);
    expect(scoreQuiz([{ cardId: 'c1', correct: true }, { cardId: 'c2', correct: false }]).scorePercent).toBe(50);
  });
});

describe('Two-Month Calendar Expiration & Backup Validation', () => {
  it('handles month-end & leap-year boundaries in UTC', () => {
    // Dec 31, 2023 + 2 months -> Feb 29, 2024 (leap year)
    expect(addCalendarMonthsUTC('2023-12-31T12:00:00.000Z', 2).toISOString()).toBe(
      '2024-02-29T12:00:00.000Z',
    );
    // Dec 31, 2026 + 2 months -> Feb 28, 2027 (non-leap year)
    const exp = addCalendarMonthsUTC('2026-12-31T12:00:00.000Z', 2).toISOString();
    expect(exp).toBe('2027-02-28T12:00:00.000Z');
    expect(isExpiredAt(exp, new Date('2027-02-28T11:59:59.000Z'))).toBe(false);
    expect(isExpiredAt(exp, new Date('2027-02-28T12:00:00.000Z'))).toBe(true);
  });

  it('rejects malformed backup files cleanly', () => {
    expect(validateBackupPayload({ app: 'Other' }).valid).toBe(false);
    expect(validateBackupPayload(null).valid).toBe(false);
  });
});
