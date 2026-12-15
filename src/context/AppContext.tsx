import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import {
  createDefaultPreferences,
  db,
  initializeAndCheckGuestExpiration,
  updatePreferences as dbUpdatePreferences,
} from '@/db/database';
import type {
  ActiveTimerState,
  FocusModeType,
  FocusSession,
  ToolId,
  UserPreferences,
} from '@/types';
import { computeRemainingSeconds } from '@/utils/timer';
import { playSubtleTone } from '@/utils/sound';
import { useAuth } from './AuthContext';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'info' | 'success' | 'warning' | 'error';
  undoAction?: () => Promise<void> | void;
}

export interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const TIMER_STORAGE_KEY = 'studentkit_active_timer_v1';
const SCROLL_POS_KEY = 'studentkit_explore_scroll_y';

interface AppContextValue {
  preferences: UserPreferences;
  ready: boolean;
  guestExpiredNotice: boolean;
  dismissGuestExpiredNotice: () => void;
  updatePrefs: (partial: Partial<UserPreferences>) => Promise<void>;
  recordToolVisit: (toolId: ToolId, activityLabel?: string) => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  confirm: (opts: ConfirmOptions) => Promise<boolean>;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  isOnline: boolean;
  // PWA install & update
  canNativeInstall: boolean;
  isInstalledStandalone: boolean;
  triggerInstallPrompt: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  offlineReady: boolean;
  needRefresh: boolean;
  applyAppUpdate: () => void;
  // Focus timer (persisted across tabs/routes/reloads)
  timerState: ActiveTimerState;
  remainingSeconds: number;
  startTimer: (opts?: { mode?: FocusModeType; durationMinutes?: number; subjectId?: string; taskId?: string }) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: (mode?: FocusModeType, customMinutes?: number) => void;
  skipTimerSession: () => void;
  // Scroll position restoration for Explore -> Tool -> Back
  saveExploreScroll: (y: number, chapterId?: ToolId) => void;
  consumeExploreScroll: () => { y: number; chapterId?: ToolId } | null;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadStoredTimer(prefs: UserPreferences): ActiveTimerState {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ActiveTimerState;
      if (parsed && typeof parsed.durationSeconds === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    mode: 'focus',
    durationSeconds: prefs.focusDurationMinutes * 60,
    startedAtMs: null,
    accumulatedElapsedMs: 0,
    running: false,
    sessionToken: crypto.randomUUID(),
  };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<UserPreferences>(createDefaultPreferences);
  const [ready, setReady] = useState(false);
  const [guestExpiredNotice, setGuestExpiredNotice] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [installPromptEvent, setInstallPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledStandalone, setIsInstalledStandalone] = useState(false);

  const [confirmState, setConfirmState] = useState<{
    opts: ConfirmOptions;
    resolve: (value: boolean) => void;
  } | null>(null);

  const [timerState, setTimerState] = useState<ActiveTimerState>(() =>
    loadStoredTimer(createDefaultPreferences()),
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    computeRemainingSeconds(loadStoredTimer(createDefaultPreferences())),
  );
  const completedTokensRef = useRef<Set<string>>(new Set());

  const {
    offlineReady: [offlineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW() {
      // registered
    },
  });

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Initialize DB & check 2-month guest expiration
  useEffect(() => {
    initializeAndCheckGuestExpiration(Boolean(user)).then(({ preferences: loaded, guestDataExpired }) => {
      setPreferences(loaded);
      setTimerState((prev) =>
        prev.running || prev.accumulatedElapsedMs > 0
          ? prev
          : { ...prev, durationSeconds: loaded.focusDurationMinutes * 60 },
      );
      if (guestDataExpired) {
        setGuestExpiredNotice(true);
      }
      setReady(true);
    });
  }, [user]);

  // Theme & reduced-motion classes
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        preferences.theme === 'dark' || (preferences.theme === 'system' && systemDark);
      root.classList.toggle('dark', isDark);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    root.classList.toggle(
      'reduced-motion',
      preferences.visualQuality === 'reduced-motion' || preferences.visualQuality === 'battery-saver',
    );
    return () => mq.removeEventListener('change', applyTheme);
  }, [preferences.theme, preferences.visualQuality]);

  // Network & PWA install detection
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const checkStandalone = () => {
      const standalone =
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((navigator as unknown as { standalone?: boolean }).standalone);
      setIsInstalledStandalone(standalone);
    };
    checkStandalone();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPromptEvent(null);
      setIsInstalledStandalone(true);
      pushToast({ title: 'StudentKit installed!', variant: 'success' });
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [pushToast]);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Persist timer & tick using wall-clock timestamps
  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timerState));
    } catch {
      // ignore
    }
    setRemainingSeconds(computeRemainingSeconds(timerState));
  }, [timerState]);

  const completeTimerSession = useCallback(
    async (state: ActiveTimerState) => {
      if (completedTokensRef.current.has(state.sessionToken)) return;
      completedTokensRef.current.add(state.sessionToken);

      const durationMin = Math.round(state.durationSeconds / 60);
      const session: FocusSession = {
        id: state.sessionToken,
        mode: state.mode,
        durationMinutes: durationMin,
        completedMinutes: durationMin,
        subjectId: state.subjectId,
        taskId: state.taskId,
        startedAt: new Date(Date.now() - state.durationSeconds * 1000).toISOString(),
        endedAt: new Date().toISOString(),
        completed: true,
      };
      await db.focusSessions.put(session);

      if (preferences.soundEnabled) {
        playSubtleTone('timer', preferences.soundVolume);
      }
      if (
        preferences.browserNotifications &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        new Notification('StudentKit Focus Timer', {
          body:
            state.mode === 'focus'
              ? `Great work! ${durationMin}m focus session completed.`
              : 'Break complete. Ready to focus again?',
        });
      }
      pushToast({
        title:
          state.mode === 'focus'
            ? `Completed ${durationMin}m focus session!`
            : 'Break finished!',
        variant: 'success',
      });

      const nextMode: FocusModeType = state.mode === 'focus' ? 'short-break' : 'focus';
      const nextSeconds =
        (nextMode === 'focus' ? preferences.focusDurationMinutes : preferences.shortBreakMinutes) * 60;

      setTimerState({
        mode: nextMode,
        durationSeconds: nextSeconds,
        startedAtMs: preferences.autoStartNextTimer ? Date.now() : null,
        accumulatedElapsedMs: 0,
        running: preferences.autoStartNextTimer,
        subjectId: state.subjectId,
        taskId: state.taskId,
        sessionToken: crypto.randomUUID(),
      });
    },
    [preferences, pushToast],
  );

  useEffect(() => {
    if (!timerState.running) return;
    const interval = window.setInterval(() => {
      const rem = computeRemainingSeconds(timerState);
      setRemainingSeconds(rem);
      if (rem <= 0) {
        void completeTimerSession(timerState);
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [timerState, completeTimerSession]);

  const updatePrefs = useCallback(async (partial: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...partial }));
    const updated = await dbUpdatePreferences(partial);
    setPreferences(updated);
  }, []);

  const recordToolVisit = useCallback(async (toolId: ToolId, activityLabel?: string) => {
    const existing = (await db.preferences.get('default')) ?? createDefaultPreferences();
    const nextRecent = [toolId, ...existing.recentTools.filter((t) => t !== toolId)].slice(0, 6);
    const updated = await dbUpdatePreferences({
      recentTools: nextRecent,
      lastTool: toolId,
      ...(activityLabel ? { lastActivityLabel: activityLabel } : {}),
    });
    setPreferences(updated);
  }, []);

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ opts, resolve });
    });
  }, []);

  const triggerInstallPrompt = useCallback(async () => {
    if (!installPromptEvent) return 'unavailable' as const;
    await installPromptEvent.prompt();
    const { outcome } = await installPromptEvent.userChoice;
    if (outcome === 'accepted') setInstallPromptEvent(null);
    return outcome;
  }, [installPromptEvent]);

  const startTimer = useCallback(
    (opts?: { mode?: FocusModeType; durationMinutes?: number; subjectId?: string; taskId?: string }) => {
      const mode = opts?.mode ?? timerState.mode;
      const mins =
        opts?.durationMinutes ??
        (mode === 'focus'
          ? preferences.focusDurationMinutes
          : mode === 'short-break'
            ? preferences.shortBreakMinutes
            : preferences.longBreakMinutes);
      setTimerState({
        mode,
        durationSeconds: Math.max(60, Math.round(mins * 60)),
        startedAtMs: Date.now(),
        accumulatedElapsedMs: 0,
        running: true,
        subjectId: opts?.subjectId ?? timerState.subjectId,
        taskId: opts?.taskId ?? timerState.taskId,
        sessionToken: crypto.randomUUID(),
      });
    },
    [preferences, timerState.mode, timerState.subjectId, timerState.taskId],
  );

  const pauseTimer = useCallback(() => {
    setTimerState((prev) => {
      if (!prev.running || prev.startedAtMs === null) return prev;
      return {
        ...prev,
        accumulatedElapsedMs: prev.accumulatedElapsedMs + Math.max(0, Date.now() - prev.startedAtMs),
        startedAtMs: null,
        running: false,
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    setTimerState((prev) => {
      if (prev.running) return prev;
      return {
        ...prev,
        startedAtMs: Date.now(),
        running: true,
      };
    });
  }, []);

  const resetTimer = useCallback(
    (mode?: FocusModeType, customMinutes?: number) => {
      const targetMode = mode ?? timerState.mode;
      const mins =
        customMinutes ??
        (targetMode === 'focus'
          ? preferences.focusDurationMinutes
          : targetMode === 'short-break'
            ? preferences.shortBreakMinutes
            : preferences.longBreakMinutes);
      setTimerState((prev) => ({
        mode: targetMode,
        durationSeconds: Math.max(60, Math.round(mins * 60)),
        startedAtMs: null,
        accumulatedElapsedMs: 0,
        running: false,
        subjectId: prev.subjectId,
        taskId: prev.taskId,
        sessionToken: crypto.randomUUID(),
      }));
    },
    [preferences, timerState.mode],
  );

  const skipTimerSession = useCallback(() => {
    const nextMode: FocusModeType = timerState.mode === 'focus' ? 'short-break' : 'focus';
    resetTimer(nextMode);
  }, [resetTimer, timerState.mode]);

  const saveExploreScroll = useCallback((y: number, chapterId?: ToolId) => {
    try {
      sessionStorage.setItem(SCROLL_POS_KEY, JSON.stringify({ y, chapterId }));
    } catch {
      // ignore
    }
  }, []);

  const consumeExploreScroll = useCallback(() => {
    try {
      const raw = sessionStorage.getItem(SCROLL_POS_KEY);
      if (!raw) return null;
      sessionStorage.removeItem(SCROLL_POS_KEY);
      return JSON.parse(raw) as { y: number; chapterId?: ToolId };
    } catch {
      return null;
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        preferences,
        ready,
        guestExpiredNotice,
        dismissGuestExpiredNotice: () => setGuestExpiredNotice(false),
        updatePrefs,
        recordToolVisit,
        toasts,
        pushToast,
        dismissToast,
        confirm,
        commandPaletteOpen,
        setCommandPaletteOpen,
        quickAddOpen,
        setQuickAddOpen,
        isOnline,
        canNativeInstall: Boolean(installPromptEvent),
        isInstalledStandalone,
        triggerInstallPrompt,
        offlineReady,
        needRefresh,
        applyAppUpdate: () => void updateServiceWorker(true),
        timerState,
        remainingSeconds,
        startTimer,
        pauseTimer,
        resumeTimer,
        resetTimer,
        skipTimerSession,
        saveExploreScroll,
        consumeExploreScroll,
      }}
    >
      {children}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
        >
          <div className="sk-card w-full max-w-md p-6 shadow-2xl">
            <h2 id="confirm-title" className="text-lg font-bold">
              {confirmState.opts.title}
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {confirmState.opts.description}
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(false);
                  setConfirmState(null);
                }}
                className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmState.resolve(true);
                  setConfirmState(null);
                }}
                className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold text-white ${
                  confirmState.opts.destructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {confirmState.opts.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
