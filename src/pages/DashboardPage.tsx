import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Flame,
  GraduationCap,
  ListChecks,
  Play,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Wallet,
} from 'lucide-react';
import { TOOL_BY_ID, TOOLS_META } from '@/constants/tools';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type {
  AttendanceSubjectStats,
  Exam,
  FocusSession,
  SemesterRecord,
  StudyTask,
  Subject,
  Transaction,
} from '@/types';
import { calculateAttendanceStats } from '@/utils/attendance';
import { calculateCGPA } from '@/utils/gpa';
import { formatMoney, summarizeExpenses } from '@/utils/finance';
import { getExamCountdownParts } from '@/utils/scheduler';
import { calculateStudyStreak } from '@/utils/timer';
import { AccessibleBarChart, ProgressRing } from '@/components/common/CommonUI';
import { ToolIcon } from '@/components/layout/AppShell';
import { createTiltHandlers } from '@/utils/tilt';

const SectionHeader: React.FC<{
  title: string;
  href: string;
  linkLabel: string;
  icon: React.ReactNode;
  accent?: string;
}> = ({ title, href, linkLabel, icon, accent = '#6366f1' }) => (
  <div className="flex items-center justify-between gap-2">
    <h2 className="flex items-center gap-2.5 text-base font-bold">
      <span className="sk-icon-tile h-8 w-8" style={{ ['--accent' as string]: accent }}>
        {icon}
      </span>
      {title}
    </h2>
    <Link
      to={href}
      className="text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-700 dark:text-indigo-400"
    >
      {linkLabel} →
    </Link>
  </div>
);

export const DashboardPage: React.FC = () => {
  const { preferences, setQuickAddOpen, updatePrefs } = useApp();
  const navigate = useNavigate();
  const tilt = createTiltHandlers(5);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [attendanceStats, setAttendanceStats] = useState<AttendanceSubjectStats[]>([]);
  const [semesters, setSemesters] = useState<SemesterRecord[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(preferences.studentName);

  useEffect(() => {
    setNameDraft(preferences.studentName);
  }, [preferences.studentName]);

  useEffect(() => {
    Promise.all([
      db.subjects.toArray(),
      db.tasks.toArray(),
      db.exams.toArray(),
      db.focusSessions.toArray(),
      db.attendanceStats.toArray(),
      db.semesters.toArray(),
      db.transactions.toArray(),
    ]).then(([s, t, e, f, a, sem, tx]) => {
      setSubjects(s);
      setTasks(t);
      setExams(e);
      setSessions(f);
      setAttendanceStats(a);
      setSemesters(sem);
      setTransactions(tx);
    });
  }, []);

  const today = useMemo(() => new Date(), []);
  const todayKey = format(today, 'yyyy-MM-dd');
  const monthKey = format(today, 'yyyy-MM');

  const greeting =
    today.getHours() < 12 ? 'Good Morning' : today.getHours() < 17 ? 'Good Afternoon' : 'Good Evening';

  const todayTasks = useMemo(
    () => tasks.filter((t) => (t.scheduledDate || t.dueDate) === todayKey),
    [tasks, todayKey],
  );
  const completedTodayCount = useMemo(
    () => tasks.filter((t) => t.completed && t.completedAt?.startsWith(todayKey)).length,
    [tasks, todayKey],
  );
  const upcomingDeadlines = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed)
        .slice()
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
        .slice(0, 5),
    [tasks],
  );
  const upcomingExams = useMemo(
    () =>
      exams
        .filter((e) => new Date(e.examDateTime).getTime() > Date.now())
        .slice()
        .sort((a, b) => a.examDateTime.localeCompare(b.examDateTime))
        .slice(0, 4),
    [exams],
  );

  const todayFocusMinutes = useMemo(
    () =>
      sessions
        .filter((s) => s.mode === 'focus' && s.completed && s.endedAt.startsWith(todayKey))
        .reduce((acc, s) => acc + s.completedMinutes, 0),
    [sessions, todayKey],
  );

  const weeklyChartData = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dt = subDays(today, 6 - i);
      const key = format(dt, 'yyyy-MM-dd');
      const mins = sessions
        .filter((s) => s.mode === 'focus' && s.completed && s.endedAt.startsWith(key))
        .reduce((sum, s) => sum + s.completedMinutes, 0);
      return {
        label: format(dt, 'EEE'),
        value: mins,
        color: i === 6 ? '#4F46E5' : '#818CF8',
      };
    });
  }, [sessions, today]);

  const studyStreak = useMemo(
    () =>
      calculateStudyStreak(
        sessions,
        tasks.filter((t) => t.completed && t.completedAt).map((t) => t.completedAt!),
        today,
      ),
    [sessions, tasks, today],
  );

  const attendanceWarnings = useMemo(() => {
    return attendanceStats
      .map((stat) => {
        const subject = subjects.find((s) => s.id === stat.subjectId);
        const calc = calculateAttendanceStats(
          stat.attended,
          stat.total,
          stat.targetPercent || preferences.defaultAttendanceTarget,
        );
        return { subjectName: subject?.name ?? 'Subject', calc };
      })
      .filter((x) => x.calc.status === 'warning' || x.calc.status === 'critical');
  }, [attendanceStats, subjects, preferences.defaultAttendanceTarget]);

  const cgpaSummary = useMemo(() => calculateCGPA(semesters), [semesters]);
  const expenseSummary = useMemo(
    () =>
      summarizeExpenses(
        transactions,
        preferences.currency,
        preferences.monthlyBudgetMinor,
        [],
        monthKey,
      ),
    [transactions, preferences.currency, preferences.monthlyBudgetMinor, monthKey],
  );

  const goalPercent =
    preferences.dailyStudyGoalMinutes > 0
      ? Math.min(100, Math.round((todayFocusMinutes / preferences.dailyStudyGoalMinutes) * 100))
      : 0;

  const lastToolMeta = preferences.lastTool ? TOOL_BY_ID[preferences.lastTool] : null;

  const saveName = async () => {
    await updatePrefs({ studentName: nameDraft.trim() });
    setEditingName(false);
  };

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="sk-card relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-56 w-72 rounded-full bg-gradient-to-br from-indigo-500/25 via-violet-500/20 to-cyan-500/25 blur-3xl"
        />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="sk-eyebrow">
              <span className="sk-pulse-dot h-1.5 w-1.5 rounded-full bg-indigo-500" />
              {format(today, 'EEEE, MMMM d, yyyy')}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
                {greeting}
                {preferences.studentName ? `, ${preferences.studentName}` : ''}!{' '}
              </h1>
              {editingName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveName();
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Your name"
                    className="min-h-9 rounded-lg border border-slate-300 bg-transparent px-2.5 text-sm dark:border-slate-700"
                  />
                  <button
                    type="submit"
                    className="min-h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white"
                  >
                    Save
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  {preferences.studentName ? 'Edit name' : '+ Set your name'}
                </button>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {preferences.course || 'Your personalized academic & productivity command center.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {lastToolMeta && (
              <button
                type="button"
                onClick={() => navigate(lastToolMeta.route)}
                className="sk-btn-ghost min-h-11 rounded-xl px-4 text-xs"
              >
                <Play className="h-3.5 w-3.5 text-indigo-500" />
                Continue: {lastToolMeta.shortName}
              </button>
            )}
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="sk-btn-primary min-h-11 px-4 text-xs"
            >
              <Plus className="h-4 w-4" />
              Quick Add
            </button>
          </div>
        </div>
      </div>

      {/* Top KPI Cards (real data only) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          to="/tools/focus"
          data-s3d=""
          className="sk-card sk-tilt fn-brut flex items-center justify-between p-4"
          style={{ ['--accent' as string]: '#10B981' }}
          onMouseMove={tilt.onMouseMove}
          onMouseLeave={tilt.onMouseLeave}
        >
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Daily Focus Goal</p>
            <p className="mt-1 text-2xl font-extrabold">
              {todayFocusMinutes}m{' '}
              <span className="text-sm font-medium text-slate-400">/ {preferences.dailyStudyGoalMinutes}m</span>
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Flame className="h-3.5 w-3.5" /> {studyStreak}-day streak
            </p>
          </div>
          <ProgressRing percent={goalPercent} size={68} strokeWidth={7} color="#10B981" />
        </Link>

        <Link
          to="/tools/planner"
          data-s3d=""
          className="sk-card sk-tilt fn-brut p-4"
          style={{ ['--accent' as string]: '#4F46E5' }}
          onMouseMove={tilt.onMouseMove}
          onMouseLeave={tilt.onMouseLeave}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tasks Today</p>
            <span className="sk-icon-tile h-8 w-8" style={{ ['--accent' as string]: '#4F46E5' }}>
              <ListChecks className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold">{completedTodayCount} completed</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {todayTasks.filter((t) => !t.completed).length} scheduled for today ·{' '}
            {tasks.filter((t) => !t.completed).length} total pending
          </p>
        </Link>

        <Link
          to="/tools/cgpa"
          data-s3d=""
          className="sk-card sk-tilt fn-brut p-4"
          style={{ ['--accent' as string]: '#6366F1' }}
          onMouseMove={tilt.onMouseMove}
          onMouseLeave={tilt.onMouseLeave}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Current CGPA</p>
            <span className="sk-icon-tile h-8 w-8" style={{ ['--accent' as string]: '#6366F1' }}>
              <GraduationCap className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold">
            {cgpaSummary.totalCredits > 0 ? cgpaSummary.gpa.toFixed(2) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {cgpaSummary.totalCredits > 0
              ? `${cgpaSummary.totalCredits} credits across ${semesters.length} semesters`
              : 'Add semesters to track CGPA'}
          </p>
        </Link>

        <Link
          to="/tools/expenses"
          data-s3d=""
          className="sk-card sk-tilt fn-brut p-4"
          style={{ ['--accent' as string]: '#10B981' }}
          onMouseMove={tilt.onMouseMove}
          onMouseLeave={tilt.onMouseLeave}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Monthly Spending</p>
            <span className="sk-icon-tile h-8 w-8" style={{ ['--accent' as string]: '#0D9488' }}>
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-extrabold">
            {formatMoney(expenseSummary.totalExpenseMinor, preferences.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Budget left: {formatMoney(expenseSummary.remainingBudgetMinor, preferences.currency)}
          </p>
        </Link>
      </div>

      {/* Favorite & Quick Access Tools */}
      <section className="sk-card p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2.5 text-base font-bold">
            <span className="sk-icon-tile h-8 w-8" style={{ ['--accent' as string]: '#7C3AED' }}>
              <Sparkles className="h-4 w-4" />
            </span>
            Your Tools (10 in 1)
          </h2>
          <Link
            to="/tools"
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Customize Favorites →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {TOOLS_META.map((tool) => {
            const isFav = preferences.favoriteTools.includes(tool.id);
            return (
              <Link
                key={tool.id}
                to={tool.route}
                className="group flex items-center gap-2.5 rounded-xl border border-slate-200 p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-[0_14px_30px_-18px_rgba(79,70,229,0.55)] dark:border-slate-800"
                style={{ ['--accent' as string]: tool.accentHex }}
              >
                <span
                  className="sk-icon-tile h-9 w-9 shrink-0 transition-transform duration-300 group-hover:scale-105"
                  style={{ backgroundColor: tool.accentHex }}
                >
                  <ToolIcon toolId={tool.id} className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold">{tool.shortName}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {isFav ? '★ Favorite' : tool.category}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Main Grid: Today's Schedule, Weekly Chart, Exams & Attendance Alerts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="sk-card p-5 lg:col-span-2">
          <SectionHeader
            title="Weekly Focus Activity (Minutes)"
            href="/tools/focus"
            linkLabel="Open Focus Timer"
            icon={<Target className="h-4 w-4" />}
            accent="#4F46E5"
          />
          <div className="mt-4">
            <AccessibleBarChart data={weeklyChartData} unit="m" height={150} />
          </div>
        </section>

        <section className="sk-card p-5">
          <SectionHeader
            title="Upcoming Exams"
            href="/tools/exams"
            linkLabel="Manage"
            icon={<Trophy className="h-4 w-4" />}
            accent="#0EA5E9"
          />
          {upcomingExams.length === 0 ? (
            <div className="mt-6 text-center text-xs text-slate-500">
              <Clock className="mx-auto mb-2 h-7 w-7 text-slate-400" />
              No upcoming exams yet. Add one to generate a revision plan.
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {upcomingExams.map((exam) => {
                const cd = getExamCountdownParts(exam.examDateTime);
                return (
                  <li
                    key={exam.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-3 transition-colors hover:border-sky-300 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{exam.name}</p>
                      <p className="text-xs text-slate-500">
                        {format(new Date(exam.examDateTime), 'MMM d, h:mm a')}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                      {cd.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="sk-card p-5 lg:col-span-2">
          <SectionHeader
            title="Upcoming Deadlines & Schedule"
            href="/tools/planner"
            linkLabel="Open Planner"
            icon={<Calendar className="h-4 w-4" />}
            accent="#6366F1"
          />
          {upcomingDeadlines.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-4 text-center text-xs text-slate-500">
              <Calendar className="mb-2 h-7 w-7 text-slate-400" />
              Your study queue is clear. Use Quick Add or Study Planner to add tasks.
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {upcomingDeadlines.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      Due {t.dueDate} · {t.estimatedMinutes} min · {t.priority} priority
                    </p>
                  </div>
                  <Link
                    to="/tools/planner"
                    className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    View <ArrowRight className="inline h-3 w-3" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="sk-card p-5">
          <SectionHeader
            title="Attendance Alerts"
            href="/tools/attendance"
            linkLabel="Open"
            icon={<AlertTriangle className="h-4 w-4" />}
            accent="#14B8A6"
          />
          {attendanceWarnings.length === 0 ? (
            <div className="mt-6 text-center text-xs text-slate-500">
              <Sparkles className="mx-auto mb-2 h-7 w-7 text-teal-500" />
              {attendanceStats.length === 0
                ? 'Track attendance per subject to see safe-bunk and alert summaries.'
                : 'All tracked subjects are comfortably above your attendance target!'}
            </div>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {attendanceWarnings.map((w) => (
                <li
                  key={w.subjectName}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/30"
                >
                  <p className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {w.subjectName} ({w.calc.currentPercent}%)
                  </p>
                  <p className="mt-1 text-amber-800 dark:text-amber-300">{w.calc.message}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
