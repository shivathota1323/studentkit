import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  Calculator,
  Calendar,
  Check,
  Clock,
  Download,
  FileText,
  FileUser,
  Flame,
  GraduationCap,
  LayoutDashboard,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Terminal,
  Timer,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import { useTimeTravel } from '@/context/TimeTravelContext';
import { calculateCGPA } from '@/utils/gpa';
import { calculateAttendanceStats } from '@/utils/attendance';
import { formatMoney, summarizeExpenses } from '@/utils/finance';
import type { ToolId } from '@/types';
import { format } from 'date-fns';

interface LiveSnapshot {
  pendingTasks: number;
  upcomingExamsCount: number;
  nextExamName: string;
  nextExamIso: string;
  todayFocusMins: number;
  attendanceAvg: number;
  cgpa: number;
  totalCredits: number;
  cardCount: number;
  monthlySpentMinor: number;
  resumeCount: number;
}

const MATH_DEMOS = [
  { expr: 'sin(45°)² + cos(45°)²', out: '1.0000' },
  { expr: '∫ 3x² dx  [0 → 2]', out: '8.0000' },
  { expr: '√(144) + log₁₀(1000)', out: '15.000' },
  { expr: '(8.6 × 9.5)%', out: '81.70%' },
];

const CURRENCY_PREVIEW = [
  { code: 'INR', symbol: '₹', spent: '₹4,280', budget: '₹10,000' },
  { code: 'USD', symbol: '$', spent: '$214', budget: '$500' },
  { code: 'EUR', symbol: '€', spent: '€186', budget: '€450' },
];

export const MultiUiShowcase: React.FC<{
  onEnterCylinder: () => void;
  onOpenInstall: () => void;
}> = ({ onEnterCylinder, onOpenInstall }) => {
  const { preferences, isInstalledStandalone } = useApp();
  const { launchTool } = useTimeTravel();
  const navigate = useNavigate();

  const [category, setCategory] = useState<'All' | 'Study' | 'Academics' | 'Utilities'>('All');
  const [snapshot, setSnapshot] = useState<LiveSnapshot>({
    pendingTasks: 0,
    upcomingExamsCount: 0,
    nextExamName: 'Data Structures Final',
    nextExamIso: new Date(Date.now() + 9 * 86400_000 + 14 * 3600_000).toISOString(),
    todayFocusMins: 0,
    attendanceAvg: 82,
    cgpa: 0,
    totalCredits: 0,
    cardCount: 0,
    monthlySpentMinor: 0,
    resumeCount: 0,
  });

  // Interactive micro-widget states
  const [activeDayIdx, setActiveDayIdx] = useState(1);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [miniTimerRunning, setMiniTimerRunning] = useState(false);
  const [miniTimerSec, setMiniTimerSec] = useState(25 * 60);
  const [attendedSlider, setAttendedSlider] = useState(33);
  const [gpaScale, setGpaScale] = useState<'10' | '4'>('10');
  const [cardFlipped, setCardFlipped] = useState(false);
  const [mathIdx, setMathIdx] = useState(0);
  const [currIdx, setCurrIdx] = useState(0);

  // Pull real student metrics from IndexedDB silently
  useEffect(() => {
    const todayKey = format(new Date(), 'yyyy-MM-dd');
    const monthKey = format(new Date(), 'yyyy-MM');
    Promise.all([
      db.tasks.toArray(),
      db.exams.toArray(),
      db.focusSessions.toArray(),
      db.attendanceStats.toArray(),
      db.semesters.toArray(),
      db.flashcards.count(),
      db.transactions.toArray(),
      db.resumes.count(),
    ])
      .then(([tasks, exams, sessions, attStats, semesters, cardCount, txs, resumeCount]) => {
        const pendingTasks = tasks.filter((t) => !t.completed).length;
        const upcoming = exams
          .filter((e) => new Date(e.examDateTime).getTime() > Date.now())
          .sort((a, b) => a.examDateTime.localeCompare(b.examDateTime));
        const todayFocusMins = sessions
          .filter((s) => s.mode === 'focus' && s.completed && s.endedAt.startsWith(todayKey))
          .reduce((sum, s) => sum + s.completedMinutes, 0);
        const attAvg =
          attStats.length > 0
            ? Math.round(
                attStats.reduce(
                  (sum, a) => sum + (a.total > 0 ? (a.attended / a.total) * 100 : 100),
                  0,
                ) / attStats.length,
              )
            : 82;
        const cgpaRes = calculateCGPA(semesters);
        const exp = summarizeExpenses(
          txs,
          preferences.currency,
          preferences.monthlyBudgetMinor,
          [],
          monthKey,
        );
        setSnapshot({
          pendingTasks,
          upcomingExamsCount: upcoming.length,
          nextExamName: upcoming[0]?.name ?? 'Data Structures Final',
          nextExamIso:
            upcoming[0]?.examDateTime ??
            new Date(Date.now() + 9 * 86400_000 + 14 * 3600_000).toISOString(),
          todayFocusMins,
          attendanceAvg: attAvg,
          cgpa: cgpaRes.gpa,
          totalCredits: cgpaRes.totalCredits,
          cardCount,
          monthlySpentMinor: exp.totalExpenseMinor,
          resumeCount,
        });
      })
      .catch(() => {
        // graceful fallback if IndexedDB unavailable
      });
  }, [preferences.currency, preferences.monthlyBudgetMinor]);

  // Live countdown tick
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Mini interactive Pomodoro dial inside Bento Hero
  useEffect(() => {
    if (!miniTimerRunning) return;
    const id = window.setInterval(() => {
      setMiniTimerSec((prev) => (prev > 0 ? prev - 1 : 25 * 60));
    }, 1000);
    return () => window.clearInterval(id);
  }, [miniTimerRunning]);

  // Cycling math console expression
  useEffect(() => {
    const id = window.setInterval(() => {
      setMathIdx((prev) => (prev + 1) % MATH_DEMOS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  const examParts = useMemo(() => {
    const diff = Math.max(0, new Date(snapshot.nextExamIso).getTime() - nowTick);
    const days = Math.floor(diff / 86400_000);
    const hrs = Math.floor((diff % 86400_000) / 3600_000);
    const mins = Math.floor((diff % 3600_000) / 60_000);
    const secs = Math.floor((diff % 60_000) / 1000);
    return {
      d: String(days).padStart(2, '0'),
      h: String(hrs).padStart(2, '0'),
      m: String(mins).padStart(2, '0'),
      s: String(secs).padStart(2, '0'),
    };
  }, [snapshot.nextExamIso, nowTick]);

  const attCalc = useMemo(() => calculateAttendanceStats(attendedSlider, 40, 75), [attendedSlider]);

  const matchesCategory = (id: ToolId) => {
    if (category === 'All') return true;
    const meta = TOOLS_META.find((t) => t.id === id);
    return meta?.category === category;
  };

  const handleRandomWarp = () => {
    const idx = Math.floor(Math.random() * TOOLS_META.length);
    launchTool(TOOLS_META[idx].id);
  };

  const mm = String(Math.floor(miniTimerSec / 60)).padStart(2, '0');
  const ss = String(miniTimerSec % 60).padStart(2, '0');
  const ringPct = ((25 * 60 - miniTimerSec) / (25 * 60)) * 100;
  const ringCirc = 2 * Math.PI * 34;

  const gpaBars =
    gpaScale === '10'
      ? [
          { lbl: 'S1', val: 7.9, h: 68 },
          { lbl: 'S2', val: 8.4, h: 78 },
          { lbl: 'S3', val: 8.9, h: 86 },
          { lbl: 'S4', val: snapshot.totalCredits > 0 ? Number(snapshot.cgpa.toFixed(1)) : 9.4, h: 96 },
        ]
      : [
          { lbl: 'S1', val: 3.3, h: 68 },
          { lbl: 'S2', val: 3.6, h: 78 },
          { lbl: 'S3', val: 3.8, h: 88 },
          { lbl: 'S4', val: 3.9, h: 96 },
        ];

  const currPreview = CURRENCY_PREVIEW[currIdx];

  return (
    <section className="relative overflow-hidden pt-6 pb-16 sm:pt-10 sm:pb-24">
      {/* Atmospheric aurora mesh + subtle architectural grid */}
      <div className="sk-grid-bg sk-mask-radial pointer-events-none absolute inset-0" aria-hidden="true" />
      <div
        className="animate-sk-float-slow pointer-events-none absolute -top-32 left-1/4 h-[420px] w-[420px] rounded-full bg-indigo-500/20 blur-[120px] dark:bg-indigo-600/25"
        aria-hidden="true"
      />
      <div
        className="animate-sk-float-slow pointer-events-none absolute top-24 right-1/6 h-[380px] w-[380px] rounded-full bg-cyan-400/20 blur-[110px] dark:bg-cyan-500/20"
        style={{ animationDelay: '-6s' }}
        aria-hidden="true"
      />
      <div
        className="animate-sk-float-slow pointer-events-none absolute bottom-10 left-1/3 h-[340px] w-[340px] rounded-full bg-purple-500/15 blur-[110px] dark:bg-fuchsia-600/18"
        style={{ animationDelay: '-11s' }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
        {/* Hero Centerpiece */}
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-bold text-indigo-700 backdrop-blur-md dark:text-indigo-200">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-500 dark:bg-cyan-300" />
            </span>
            10-in-1 Student Command Universe · Offline PWA · Zero Login
          </div>

          <h1 className="font-display mt-5 text-4xl font-extrabold tracking-tight sm:text-6xl lg:text-[4.1rem] lg:leading-[1.06]">
            Every Tool. Every UI.{' '}
            <span className="sk-text-aurora">One Living Desk.</span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
            Explore all 10 student super-apps in one multi-style command deck, roll smoothly into
            the <strong>3D helical cylinder</strong> below, and <strong>time-travel</strong> into
            any tool with its own cinematic wormhole jump.
          </p>

          {/* Primary Action Bar */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onEnterCylinder}
              className="group inline-flex min-h-12 items-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-500 px-6 py-3 text-sm font-bold text-white shadow-xl shadow-indigo-600/25 transition hover:scale-[1.02] hover:shadow-cyan-500/30"
            >
              <Sparkles className="h-4 w-4 transition group-hover:rotate-12" />
              Roll 3D Cylinder Explorer
              <ArrowDown className="h-4 w-4 animate-bounce" />
            </button>

            <button
              type="button"
              onClick={handleRandomWarp}
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-cyan-500/35 bg-cyan-500/10 px-5 py-3 text-sm font-bold text-cyan-800 backdrop-blur-md transition hover:bg-cyan-500/20 dark:text-cyan-200"
            >
              <Shuffle className="h-4 w-4" />
              Surprise Time-Travel
            </button>

            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="sk-glass inline-flex min-h-12 items-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition hover:border-indigo-500/50"
            >
              <LayoutDashboard className="h-4 w-4 text-indigo-500" />
              Dashboard
            </button>

            {!isInstalledStandalone && (
              <button
                type="button"
                onClick={onOpenInstall}
                className="inline-flex min-h-12 items-center gap-1.5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-500/20 dark:text-emerald-200"
              >
                <Download className="h-4 w-4" />
                Install App
              </button>
            )}
          </div>

          {/* Live Status Telemetry Bar */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Zap className="h-3.5 w-3.5 text-amber-500" />
              Instant Local IndexedDB
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              100% Private · Zero Uploads
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-rose-500" />
              10 Unique Time-Travel Portals
            </span>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'Study', 'Academics', 'Utilities'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-9 rounded-full px-4 text-xs font-bold transition ${
                  category === cat
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/25'
                    : 'border border-slate-300/70 bg-white/60 text-slate-700 hover:bg-white dark:border-slate-700/70 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {cat === 'All' ? 'All 10 Interfaces' : cat}
              </button>
            ))}
          </div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-cyan-300">
            <Sparkles className="h-3.5 w-3.5" />
            Click any module to launch its Time-Travel animation
          </p>
        </div>

        {/* =================================================================
            MULTI-UI VARIETY BENTO SHOWCASE (10 distinct UI aesthetics!)
           ================================================================= */}
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
          {/* 01 · SMART STUDY PLANNER — Glassmorphic Timeline Card (col 5) */}
          <div
            className={`sk-bento-card sk-glass group relative overflow-hidden rounded-3xl p-5 lg:col-span-5 ${
              matchesCategory('planner') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="pointer-events-none absolute -top-12 -right-12 h-36 w-36 rounded-full bg-indigo-500/20 blur-2xl" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
                  <Calendar className="h-5 w-5" />
                </span>
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-widest text-indigo-600 uppercase dark:text-indigo-300">
                    01 · Glass Timeline UI
                  </span>
                  <h2 className="font-display text-base font-extrabold">Smart Study Planner</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => launchTool('planner')}
                className="inline-flex items-center gap-1 rounded-full bg-indigo-600/15 px-3 py-1.5 text-[11px] font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white dark:text-indigo-200"
              >
                Warp <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {/* Interactive Day Pill Switcher */}
            <div className="mt-4 flex gap-1.5">
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, idx) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setActiveDayIdx(idx)}
                  className={`flex-1 rounded-xl py-1.5 text-[11px] font-bold transition ${
                    activeDayIdx === idx
                      ? 'bg-indigo-600 text-white shadow'
                      : 'bg-slate-200/60 text-slate-600 hover:bg-slate-200 dark:bg-slate-800/70 dark:text-slate-400'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>

            {/* Simulated smart schedule slots */}
            <div className="mt-3 space-y-2">
              {[
                { time: '09:00', title: activeDayIdx % 2 === 0 ? 'Algorithms Lecture' : 'OS Kernel Lab', tag: 'Core', color: '#6366F1' },
                { time: '14:30', title: activeDayIdx % 2 === 0 ? 'Revision Block · Graphs' : 'DBMS Schema Sprint', tag: 'Smart', color: '#22D3EE' },
              ].map((slot) => (
                <button
                  key={slot.time}
                  type="button"
                  onClick={() => launchTool('planner')}
                  className="flex w-full items-center justify-between rounded-2xl border border-slate-200/70 bg-white/55 px-3.5 py-2 text-left transition hover:border-indigo-400 dark:border-slate-700/60 dark:bg-slate-900/55"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                      {slot.time}
                    </span>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: slot.color }} />
                    <span className="text-xs font-semibold">{slot.title}</span>
                  </div>
                  <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-200">
                    {slot.tag}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>{snapshot.pendingTasks > 0 ? `${snapshot.pendingTasks} active tasks synced` : 'ICS export · recurring · subtasks'}</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-300">Open →</span>
            </div>
          </div>

          {/* 02 · EXAM COUNTDOWN — Retro Flip-Clock / Orbital Radar UI (col 4) */}
          <div
            className={`sk-bento-card group relative overflow-hidden rounded-3xl border border-sky-500/30 bg-gradient-to-br from-slate-950 via-sky-950/90 to-slate-950 p-5 text-white shadow-xl lg:col-span-4 ${
              matchesCategory('exams') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="pointer-events-none absolute -right-10 -bottom-10 h-36 w-36 rounded-full bg-sky-500/25 blur-2xl" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40">
                  <Clock className="h-5 w-5" />
                </span>
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-widest text-sky-300 uppercase">
                    02 · Flip-Clock Radar
                  </span>
                  <h2 className="font-display text-base font-extrabold">Exam Countdown</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => launchTool('exams')}
                className="rounded-full bg-sky-500/20 px-3 py-1.5 text-[11px] font-bold text-sky-200 ring-1 ring-sky-400/40 transition hover:bg-sky-500 hover:text-slate-950"
              >
                Warp →
              </button>
            </div>

            <p className="mt-4 truncate font-mono text-[11px] text-sky-200/80">
              NEXT TARGET: {snapshot.nextExamName.toUpperCase()}
            </p>

            {/* Live ticking flip digits */}
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {[
                { val: examParts.d, lbl: 'DAYS' },
                { val: examParts.h, lbl: 'HRS' },
                { val: examParts.m, lbl: 'MIN' },
                { val: examParts.s, lbl: 'SEC' },
              ].map((u) => (
                <div
                  key={u.lbl}
                  className="flex flex-col items-center rounded-xl border border-sky-400/25 bg-black/50 py-2.5 shadow-inner"
                >
                  <span className="font-mono text-2xl font-extrabold tracking-tight text-amber-300">
                    {u.val}
                  </span>
                  <span className="text-[9px] font-bold tracking-widest text-sky-300/75">{u.lbl}</span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between text-[11px] text-sky-200/75">
              <span>{snapshot.upcomingExamsCount > 0 ? `${snapshot.upcomingExamsCount} exams tracked` : 'Syllabus mastery & revision sync'}</span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> LIVE
              </span>
            </div>
          </div>

          {/* 03 · FOCUS TIMER — Neumorphic Radial Dial UI (col 3) */}
          <div
            className={`sk-bento-card sk-neo-dial group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-emerald-500/25 p-5 lg:col-span-3 ${
              matchesCategory('focus') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] font-bold tracking-widest text-emerald-600 uppercase dark:text-emerald-300">
                  03 · Neo Dial
                </span>
                <h2 className="font-display text-base font-extrabold">Focus Timer</h2>
              </div>
              <button
                type="button"
                onClick={() => launchTool('focus')}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 transition hover:bg-emerald-500 hover:text-white dark:text-emerald-300"
                title="Time-Travel to Focus Timer"
              >
                <Timer className="h-4 w-4" />
              </button>
            </div>

            <div className="my-2 flex items-center justify-center">
              <div className="relative flex h-24 w-24 items-center justify-center">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    className="text-slate-300/60 dark:text-slate-800"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringCirc - (ringPct / 100) * ringCirc}
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="font-mono absolute text-base font-extrabold tracking-tight">
                  {mm}:{ss}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setMiniTimerRunning((r) => !r)}
                className="inline-flex h-9 items-center gap-1 rounded-full bg-emerald-600 px-3.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-500"
              >
                {miniTimerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {miniTimerRunning ? 'Pause' : 'Try'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMiniTimerRunning(false);
                  setMiniTimerSec(25 * 60);
                }}
                aria-label="Reset preview timer"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300/60 hover:bg-slate-200/60 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => launchTool('focus')}
                className="text-[11px] font-bold text-emerald-600 hover:underline dark:text-emerald-300"
              >
                Full →
              </button>
            </div>
          </div>

          {/* 04 · ATTENDANCE — Interactive Telemetry Matrix UI (col 4) */}
          <div
            className={`sk-bento-card sk-glass group relative overflow-hidden rounded-3xl p-5 lg:col-span-4 ${
              matchesCategory('attendance') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-lg shadow-teal-600/25">
                  <UserCheck className="h-5 w-5" />
                </span>
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-widest text-teal-600 uppercase dark:text-teal-300">
                    04 · Telemetry Meter
                  </span>
                  <h2 className="font-display text-base font-extrabold">Attendance Matrix</h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => launchTool('attendance')}
                className="rounded-full bg-teal-500/15 px-3 py-1.5 text-[11px] font-bold text-teal-700 hover:bg-teal-600 hover:text-white dark:text-teal-200"
              >
                Warp →
              </button>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-display text-3xl font-extrabold" style={{ color: attCalc.status === 'healthy' ? '#14B8A6' : '#F59E0B' }}>
                {attCalc.currentPercent}%
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                  attCalc.status === 'healthy'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                }`}
              >
                {attCalc.status === 'healthy'
                  ? `Safe · Bunk ${attCalc.safeToMiss}`
                  : `Attend +${attCalc.classesNeeded}`}
              </span>
            </div>

            <input
              type="range"
              min={18}
              max={40}
              value={attendedSlider}
              onChange={(e) => setAttendedSlider(Number(e.target.value))}
              aria-label="Simulate attended classes out of 40"
              className="mt-2 w-full accent-teal-500"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-500 dark:text-slate-400">
              <span>{attendedSlider}/40 classes</span>
              <span>Target 75%</span>
            </div>

            {/* Matrix dots */}
            <div className="mt-2.5 grid grid-cols-10 gap-1">
              {Array.from({ length: 20 }, (_, i) => {
                const filled = i < Math.round((attendedSlider / 40) * 20);
                return (
                  <span
                    key={i}
                    className={`h-2 rounded-xs transition-colors ${
                      filled ? 'bg-teal-500' : 'bg-rose-400/50 dark:bg-rose-500/40'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* 05 · CGPA — Data-Viz Sparkline Deck (col 4) */}
          <div
            className={`sk-bento-card group relative overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-br from-indigo-600 via-violet-600 to-purple-700 p-5 text-white shadow-xl shadow-indigo-600/20 lg:col-span-4 ${
              matchesCategory('cgpa') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
                  <GraduationCap className="h-5 w-5" />
                </span>
                <div>
                  <span className="font-mono text-[10px] font-bold tracking-widest text-indigo-100 uppercase">
                    05 · Data-Viz Deck
                  </span>
                  <h2 className="font-display text-base font-extrabold">GPA & CGPA Tracker</h2>
                </div>
              </div>
              <div className="flex items-center gap-1 rounded-full bg-black/25 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setGpaScale('10')}
                  className={`rounded-full px-2 py-1 transition ${gpaScale === '10' ? 'bg-white text-indigo-700' : 'text-white/80'}`}
                >
                  10pt
                </button>
                <button
                  type="button"
                  onClick={() => setGpaScale('4')}
                  className={`rounded-full px-2 py-1 transition ${gpaScale === '4' ? 'bg-white text-indigo-700' : 'text-white/80'}`}
                >
                  4pt
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-end gap-3">
              <div className="flex h-20 flex-1 items-end gap-2">
                {gpaBars.map((b) => (
                  <div key={b.lbl} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <div
                      className="w-full rounded-t-lg bg-gradient-to-t from-white/45 to-cyan-200 transition-all duration-500"
                      style={{ height: `${b.h}%` }}
                    />
                    <span className="font-mono text-[10px] font-bold text-indigo-100">{b.lbl}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => launchTool('cgpa')}
                className="flex flex-col items-end rounded-2xl bg-white/15 px-3.5 py-2.5 backdrop-blur-md transition hover:bg-white/25"
              >
                <span className="text-[10px] font-bold text-indigo-100">PROJECTED</span>
                <span className="font-display text-2xl font-extrabold leading-tight">
                  {gpaScale === '10'
                    ? (snapshot.totalCredits > 0 ? snapshot.cgpa.toFixed(2) : '9.40')
                    : '3.90'}
                </span>
                <span className="text-[10px] font-bold text-cyan-200">Warp →</span>
              </button>
            </div>
          </div>

          {/* 06 · FLASHCARDS — Interactive 3D Flip Card UI (col 4) */}
          <div
            className={`sk-bento-card lg:col-span-4 ${
              matchesCategory('flashcards') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="sk-perspective h-full min-h-[196px]">
              <button
                type="button"
                onClick={() => setCardFlipped((f) => !f)}
                className={`sk-preserve-3d relative h-full min-h-[196px] w-full text-left ${
                  cardFlipped ? 'sk-rotate-y-180' : ''
                }`}
              >
                {/* Front */}
                <div className="sk-backface-hidden sk-glass absolute inset-0 flex flex-col justify-between rounded-3xl border border-purple-500/30 p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-purple-600 text-white shadow-lg shadow-purple-600/30">
                        <BookOpen className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="font-mono text-[10px] font-bold tracking-widest text-purple-600 uppercase dark:text-purple-300">
                          06 · 3D Flip Card
                        </span>
                        <h2 className="font-display text-base font-extrabold">Quiz & Flashcards</h2>
                      </div>
                    </div>
                    <span className="rounded-full bg-purple-500/15 px-2.5 py-1 text-[10px] font-bold text-purple-700 dark:text-purple-200">
                      Tap to Flip
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-bold leading-snug">
                    What algorithm schedules flashcards right before you forget them?
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{snapshot.cardCount > 0 ? `${snapshot.cardCount} cards in vault` : 'MCQ · Timed Quiz · CSV'}</span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        launchTool('flashcards');
                      }}
                      className="font-bold text-purple-600 hover:underline dark:text-purple-300"
                    >
                      Open Vault →
                    </span>
                  </div>
                </div>

                {/* Back */}
                <div className="sk-backface-hidden sk-rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-purple-400/50 bg-gradient-to-br from-purple-700 via-fuchsia-700 to-indigo-700 p-5 text-white shadow-xl">
                  <span className="font-mono text-[10px] font-bold tracking-widest text-purple-200 uppercase">
                    Answer Revealed · SM-2
                  </span>
                  <p className="font-display text-lg font-extrabold leading-snug">
                    SuperMemo-2 (SM-2) Spaced Repetition
                  </p>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-purple-100">Tap again to flip back</span>
                    <span
                      onClick={(e) => {
                        e.stopPropagation();
                        launchTool('flashcards');
                      }}
                      className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold hover:bg-white/30"
                    >
                      Warp Inside →
                    </span>
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* 07 · MATH TOOLKIT — Cyber Terminal Console UI (col 4) */}
          <button
            type="button"
            onClick={() => launchTool('math')}
            className={`sk-bento-card group relative overflow-hidden rounded-3xl border border-cyan-500/35 bg-[#040914] p-5 text-left text-cyan-50 shadow-xl lg:col-span-4 ${
              matchesCategory('math') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <span className="font-mono text-[10px] font-bold tracking-widest text-cyan-300 uppercase">
                  07 · Cyber Terminal
                </span>
              </div>
              <div className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-cyan-500/20 bg-slate-950/90 p-3 font-mono text-xs">
              <p className="text-slate-400">
                <span className="text-cyan-400">sk&gt;</span> {MATH_DEMOS[mathIdx].expr}
              </p>
              <p className="mt-1.5 flex items-center gap-2 text-lg font-extrabold text-emerald-300">
                <span>= {MATH_DEMOS[mathIdx].out}</span>
                <span className="inline-block h-4 w-2 animate-pulse bg-cyan-400" />
              </p>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <Calculator className="h-3.5 w-3.5 text-cyan-400" />
                Math Toolkit · 10 Unit Converters
              </span>
              <span className="font-bold text-cyan-300 group-hover:translate-x-0.5 transition">Warp →</span>
            </div>
          </button>

          {/* 08 · PDF TOOLKIT — Layered Prism Sheet Stack UI (col 3) */}
          <button
            type="button"
            onClick={() => launchTool('pdf')}
            className={`sk-bento-card group relative overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 via-orange-500/10 to-yellow-500/5 p-5 text-left backdrop-blur-xl lg:col-span-3 ${
              matchesCategory('pdf') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <span className="font-mono text-[10px] font-bold tracking-widest text-amber-600 uppercase dark:text-amber-300">
              08 · Prism Stack
            </span>
            <h2 className="font-display mt-0.5 text-base font-extrabold">PDF Toolkit</h2>

            {/* Hover-fanning document layers */}
            <div className="relative my-4 flex h-16 items-center justify-center">
              <div className="absolute h-14 w-11 -rotate-12 rounded-lg border border-amber-400/50 bg-amber-400/25 shadow transition-transform duration-300 group-hover:-translate-x-6 group-hover:-rotate-24" />
              <div className="absolute h-14 w-11 rotate-12 rounded-lg border border-orange-400/50 bg-orange-400/25 shadow transition-transform duration-300 group-hover:translate-x-6 group-hover:rotate-24" />
              <div className="relative flex h-15 w-12 items-center justify-center rounded-lg border border-amber-300 bg-gradient-to-b from-amber-400 to-orange-500 text-white shadow-lg">
                <FileText className="h-5 w-5" />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <Check className="h-3 w-3" /> Zero Uploads
              </span>
              <span className="text-amber-600 dark:text-amber-300">Merge/Split →</span>
            </div>
          </button>

          {/* 09 · RESUME BUILDER — Editorial Blueprint UI (col 2 -> sm 1, lg 2) wait let's use 5/4/3 or 4/3/2/3! */}
          <button
            type="button"
            onClick={() => launchTool('resume')}
            className={`sk-bento-card sk-blueprint-bg sk-scanline group relative overflow-hidden rounded-3xl border border-blue-500/35 p-5 text-left lg:col-span-2 ${
              matchesCategory('resume') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="flex items-center justify-between">
              <FileUser className="h-5 w-5 text-blue-500 dark:text-blue-300" />
              <span className="rounded bg-blue-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-blue-700 dark:text-blue-200">
                ATS
              </span>
            </div>
            <h2 className="font-display mt-2 text-sm font-extrabold">Resume Builder</h2>
            <p className="mt-0.5 font-mono text-[10px] text-blue-600 dark:text-blue-300">
              09 · Blueprint
            </p>
            <div className="mt-3 space-y-1.5 rounded-xl border border-blue-400/30 bg-white/70 p-2.5 dark:bg-slate-950/65">
              <div className="h-2 w-2/3 rounded-full bg-blue-500/80" />
              <div className="h-1.5 w-full rounded-full bg-slate-300 dark:bg-slate-700" />
              <div className="h-1.5 w-5/6 rounded-full bg-slate-300 dark:bg-slate-700" />
              <div className="h-1.5 w-4/5 rounded-full bg-cyan-400/70" />
            </div>
            <p className="mt-2.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
              {snapshot.resumeCount > 0 ? `${snapshot.resumeCount} saved · PDF →` : '3 Templates →'}
            </p>
          </button>

          {/* 10 · EXPENSE TRACKER — Fintech Ledger Ticker UI (col 3) */}
          <div
            className={`sk-bento-card group relative overflow-hidden rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/90 via-slate-950 to-teal-950/85 p-5 text-white shadow-xl lg:col-span-3 ${
              matchesCategory('expenses') ? '' : 'opacity-25 grayscale'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="font-mono text-[10px] font-bold tracking-widest text-emerald-300 uppercase">
                  10 · Fintech Ledger
                </span>
                <h2 className="font-display text-base font-extrabold">Expense Tracker</h2>
              </div>
              <Wallet className="h-5 w-5 text-amber-300" />
            </div>

            <div className="mt-3 flex items-baseline justify-between">
              <span className="font-display text-2xl font-extrabold text-emerald-300">
                {snapshot.monthlySpentMinor > 0
                  ? formatMoney(snapshot.monthlySpentMinor, preferences.currency)
                  : currPreview.spent}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                / {currPreview.budget}
              </span>
            </div>

            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[44%] rounded-full bg-gradient-to-r from-emerald-400 to-amber-300" />
            </div>

            <div className="mt-3 flex items-center justify-between">
              <div className="flex gap-1">
                {CURRENCY_PREVIEW.map((c, idx) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setCurrIdx(idx)}
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold transition ${
                      currIdx === idx
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-white/10 text-slate-300 hover:bg-white/20'
                    }`}
                  >
                    {c.symbol}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => launchTool('expenses')}
                className="text-[11px] font-bold text-amber-300 hover:underline"
              >
                Vault →
              </button>
            </div>
          </div>
        </div>

        {/* Scrolling Capabilities Marquee */}
        <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200/70 bg-white/40 py-2.5 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/50">
          <div className="animate-sk-marquee flex w-max items-center gap-8 whitespace-nowrap text-xs font-bold text-slate-600 dark:text-slate-300">
            {[...TOOLS_META, ...TOOLS_META].map((t, i) => (
              <button
                key={`${t.id}-${i}`}
                type="button"
                onClick={() => launchTool(t.id)}
                className="inline-flex items-center gap-2 transition hover:text-indigo-500 dark:hover:text-cyan-300"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: t.accentHex }}
                />
                <span>{t.number}</span>
                <span>{t.name}</span>
                <span className="text-slate-400">·</span>
              </button>
            ))}
          </div>
        </div>

        {/* Transition cue into the 3D Rolling Cylinder */}
        <div className="mt-12 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={onEnterCylinder}
            className="group flex flex-col items-center gap-2 text-xs font-bold tracking-[0.22em] text-indigo-600 uppercase transition hover:text-cyan-500 dark:text-cyan-300"
          >
            <span>Scroll to spin the 3D Rolling Cylinder</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-500/40 bg-indigo-500/10 transition group-hover:scale-110">
              <ArrowDown className="h-4 w-4 animate-bounce" />
            </span>
          </button>
        </div>
      </div>
    </section>
  );
};
