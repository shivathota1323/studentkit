import React, { useEffect, useMemo, useState } from 'react';
import { Maximize2, Minimize2, Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { FocusModeType, FocusSession, StudyTask, Subject } from '@/types';
import { calculateStudyStreak, formatTimerDisplay } from '@/utils/timer';
import { AccessibleBarChart, ProgressRing } from '@/components/common/CommonUI';
import { ToolMini3D } from '@/components/three/ToolMini3D';

export const FocusTimerPage: React.FC = () => {
  const {
    preferences,
    updatePrefs,
    recordToolVisit,
    timerState,
    remainingSeconds,
    startTimer,
    pauseTimer,
    resumeTimer,
    resetTimer,
    skipTimerSession,
  } = useApp();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [fullscreenFocus, setFullscreenFocus] = useState(false);

  const loadData = async () => {
    const [s, t, f] = await Promise.all([
      db.subjects.toArray(),
      db.tasks.toArray(),
      db.focusSessions.toArray(),
    ]);
    setSubjects(s);
    setTasks(t.filter((x) => !x.completed));
    setSessions(f.sort((a, b) => b.endedAt.localeCompare(a.endedAt)));
  };

  useEffect(() => {
    void recordToolVisit('focus', 'Running Focus Timer');
    void loadData();
  }, [recordToolVisit, timerState.sessionToken]);

  const progressPct =
    timerState.durationSeconds > 0
      ? Math.round(((timerState.durationSeconds - remainingSeconds) / timerState.durationSeconds) * 100)
      : 0;

  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const todayFocusedMin = useMemo(
    () =>
      sessions
        .filter((s) => s.mode === 'focus' && s.completed && s.endedAt.startsWith(todayKey))
        .reduce((sum, s) => sum + s.completedMinutes, 0),
    [sessions, todayKey],
  );
  const totalFocusedHours = useMemo(
    () =>
      (
        sessions
          .filter((s) => s.mode === 'focus' && s.completed)
          .reduce((sum, s) => sum + s.completedMinutes, 0) / 60
      ).toFixed(1),
    [sessions],
  );

  const streak = useMemo(() => calculateStudyStreak(sessions, []), [sessions]);

  const weeklyChart = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const dt = subDays(new Date(), 6 - i);
      const key = format(dt, 'yyyy-MM-dd');
      const mins = sessions
        .filter((s) => s.mode === 'focus' && s.completed && s.endedAt.startsWith(key))
        .reduce((sum, s) => sum + s.completedMinutes, 0);
      return { label: format(dt, 'EEE'), value: mins, color: '#10B981' };
    });
  }, [sessions]);

  const switchMode = (mode: FocusModeType) => {
    resetTimer(mode);
  };

  const requestNotif = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    await updatePrefs({ browserNotifications: perm === 'granted' });
  };

  return (
    <div
      className={
        fullscreenFocus
          ? 'fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--sk-bg)] p-6'
          : 'space-y-6'
      }
    >
      {!fullscreenFocus && (
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Focus Timer</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Timestamp-accurate Pomodoro sessions that stay exact across tab switches and page refreshes.
            </p>
          </div>
          <ToolMini3D
            toolId="focus"
            metricLabel="Today vs Goal"
            metricValue={`${todayFocusedMin} / ${preferences.dailyStudyGoalMinutes} min`}
            progressPercent={Math.min(
              100,
              Math.round((todayFocusedMin / Math.max(1, preferences.dailyStudyGoalMinutes)) * 100),
            )}
          />
        </div>
      )}

      <div className={fullscreenFocus ? 'w-full max-w-lg text-center' : 'grid gap-6 lg:grid-cols-12'}>
        {/* Main Timer Card */}
        <section className={`sk-card flex flex-col items-center p-6 sm:p-8 ${fullscreenFocus ? '' : 'lg:col-span-7'}`}>
          <div className="flex w-full items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['focus', `Focus (${preferences.focusDurationMinutes}m)`],
                  ['short-break', `Short (${preferences.shortBreakMinutes}m)`],
                  ['long-break', `Long (${preferences.longBreakMinutes}m)`],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => switchMode(mode)}
                  className={`min-h-10 rounded-xl px-3.5 text-xs font-bold ${
                    timerState.mode === mode
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setFullscreenFocus((f) => !f)}
              aria-label={fullscreenFocus ? 'Exit full-screen focus' : 'Enter full-screen focus'}
              className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800"
            >
              {fullscreenFocus ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>

          <div className="my-8">
            <ProgressRing
              percent={progressPct}
              size={230}
              strokeWidth={14}
              color={timerState.mode === 'focus' ? '#10B981' : '#0EA5E9'}
              label={formatTimerDisplay(remainingSeconds)}
              sublabel={timerState.mode === 'focus' ? 'Stay focused' : 'Recharge'}
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {!timerState.running ? (
              <button
                type="button"
                onClick={() =>
                  timerState.accumulatedElapsedMs > 0 ? resumeTimer() : startTimer({ mode: timerState.mode })
                }
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-emerald-600 px-7 text-sm font-bold text-white shadow-lg hover:bg-emerald-700"
              >
                <Play className="h-4 w-4" />
                {timerState.accumulatedElapsedMs > 0 ? 'Resume' : 'Start Focus'}
              </button>
            ) : (
              <button
                type="button"
                onClick={pauseTimer}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-amber-500 px-7 text-sm font-bold text-white hover:bg-amber-600"
              >
                <Pause className="h-4 w-4" /> Pause
              </button>
            )}

            <button
              type="button"
              onClick={() => resetTimer(timerState.mode)}
              aria-label="Reset timer"
              className="flex min-h-12 min-w-12 items-center justify-center rounded-2xl border border-slate-300 dark:border-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={skipTimerSession}
              aria-label="Skip to next phase"
              className="flex min-h-12 min-w-12 items-center justify-center rounded-2xl border border-slate-300 dark:border-slate-700"
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>

          {!fullscreenFocus && (
            <div className="mt-6 grid w-full gap-3 border-t border-slate-200 pt-5 dark:border-slate-800 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Subject</label>
                <select
                  value={timerState.subjectId || ''}
                  onChange={(e) =>
                    startTimer({
                      mode: timerState.mode,
                      subjectId: e.target.value || undefined,
                    })
                  }
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">General Study</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Linked Task</label>
                <select
                  value={timerState.taskId || ''}
                  onChange={(e) =>
                    startTimer({
                      mode: timerState.mode,
                      taskId: e.target.value || undefined,
                    })
                  }
                  className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">No specific task</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </section>

        {!fullscreenFocus && (
          <section className="space-y-4 lg:col-span-5">
            {/* Custom durations & sound */}
            <div className="sk-card space-y-3 p-5">
              <h2 className="text-base font-bold">Timer Preferences</h2>
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="mb-1 block font-semibold">Focus (m)</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={preferences.focusDurationMinutes}
                    onChange={(e) =>
                      void updatePrefs({ focusDurationMinutes: Math.max(5, Number(e.target.value) || 25) })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Short (m)</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={preferences.shortBreakMinutes}
                    onChange={(e) =>
                      void updatePrefs({ shortBreakMinutes: Math.max(1, Number(e.target.value) || 5) })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Long (m)</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={preferences.longBreakMinutes}
                    onChange={(e) =>
                      void updatePrefs({ longBreakMinutes: Math.max(5, Number(e.target.value) || 15) })
                    }
                    className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={preferences.autoStartNextTimer}
                    onChange={(e) => void updatePrefs({ autoStartNextTimer: e.target.checked })}
                  />
                  Auto-start next session
                </label>

                <button
                  type="button"
                  onClick={() => void updatePrefs({ soundEnabled: !preferences.soundEnabled })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold dark:border-slate-800"
                >
                  {preferences.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  Sound {preferences.soundEnabled ? 'On' : 'Off'}
                </button>

                <button
                  type="button"
                  onClick={() => void requestNotif()}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold dark:border-slate-800"
                >
                  Notifications: {preferences.browserNotifications ? 'On' : 'Enable'}
                </button>
              </div>
            </div>

            <div className="sk-card p-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">Total Focused: {totalFocusedHours}h</span>
                <span className="font-bold text-emerald-600">{streak}-day streak</span>
              </div>
              <div className="mt-4">
                <AccessibleBarChart data={weeklyChart} unit="m" height={120} />
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
