import type { ActiveTimerState, FocusSession } from '@/types';
import { format, subDays } from 'date-fns';

/**
 * Computes accurate remaining seconds using real wall-clock timestamps
 * so tab throttling, device sleep, or page refresh never skews timer duration.
 */
export function computeRemainingSeconds(state: ActiveTimerState, nowMs = Date.now()): number {
  const activeElapsedMs =
    state.running && state.startedAtMs !== null ? Math.max(0, nowMs - state.startedAtMs) : 0;
  const totalElapsedSeconds = Math.floor((state.accumulatedElapsedMs + activeElapsedMs) / 1000);
  return Math.max(0, state.durationSeconds - totalElapsedSeconds);
}

export function computeElapsedSeconds(state: ActiveTimerState, nowMs = Date.now()): number {
  const activeElapsedMs =
    state.running && state.startedAtMs !== null ? Math.max(0, nowMs - state.startedAtMs) : 0;
  return Math.min(state.durationSeconds, Math.floor((state.accumulatedElapsedMs + activeElapsedMs) / 1000));
}

export function formatTimerDisplay(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function calculateStudyStreak(
  sessions: FocusSession[],
  completedTaskDates: string[],
  todayDate = new Date(),
): number {
  const activeDays = new Set<string>();
  for (const s of sessions) {
    if (s.mode === 'focus' && s.completed && s.completedMinutes > 0) {
      activeDays.add(s.endedAt.slice(0, 10));
    }
  }
  for (const d of completedTaskDates) {
    if (d) activeDays.add(d.slice(0, 10));
  }

  let streak = 0;
  const todayKey = format(todayDate, 'yyyy-MM-dd');
  // If user hasn't logged activity today yet, allow streak ending yesterday to still show.
  let offset = activeDays.has(todayKey) ? 0 : 1;

  while (true) {
    const checkKey = format(subDays(todayDate, offset), 'yyyy-MM-dd');
    if (activeDays.has(checkKey)) {
      streak += 1;
      offset += 1;
    } else {
      break;
    }
  }

  return streak;
}
