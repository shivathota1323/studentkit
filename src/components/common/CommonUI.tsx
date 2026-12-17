import React from 'react';
import { AlertCircle, CheckCircle2, Cloud, CloudOff, Info, RefreshCw, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo } from './BrandLogo';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed right-4 bottom-20 z-50 flex w-full max-w-sm flex-col gap-2 md:bottom-6"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="sk-card sk-glass flex items-start gap-3 p-3.5 shadow-xl"
          role="status"
          style={{ animation: 'sk-fade-up 0.4s cubic-bezier(0.22, 1, 0.36, 1) both' }}
        >
          <span className="mt-0.5 shrink-0">
            {t.variant === 'success' && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
            {t.variant === 'error' && <AlertCircle className="h-5 w-5 text-red-500" />}
            {t.variant === 'warning' && <AlertCircle className="h-5 w-5 text-amber-500" />}
            {t.variant === 'info' && <Info className="h-5 w-5 text-indigo-500" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{t.title}</p>
            {t.description && (
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{t.description}</p>
            )}
            {t.undoAction && (
              <button
                type="button"
                onClick={() => {
                  void t.undoAction?.();
                  dismissToast(t.id);
                }}
                className="mt-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Undo
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(t.id)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, title, description, actionLabel, onAction }) => (
  <div className="sk-card relative flex flex-col items-center justify-center overflow-hidden px-6 py-12 text-center">
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-20 left-1/2 h-40 w-56 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500/20 via-violet-500/15 to-cyan-500/20 blur-2xl"
    />
    <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_16px_30px_-16px_rgba(79,70,229,0.9)]">
      {icon}
    </div>
    <h3 className="relative text-base font-bold">{title}</h3>
    <p className="relative mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="sk-btn-primary relative mt-5 min-h-11 px-5 py-2.5 text-sm"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const LoadingScreen: React.FC<{ message?: string }> = ({ message = 'Loading StudentKit...' }) => (
  <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5 p-8">
    <div className="relative flex h-24 w-24 items-center justify-center">
      <span className="sk-loader-ring" aria-hidden="true" />
      <span className="sk-loader-ring delay" aria-hidden="true" />
      <BrandLogo size={54} />
    </div>
    <div className="text-center">
      <p className="font-display text-sm font-extrabold tracking-tight">StudentKit</p>
      <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-300">{message}</p>
    </div>
  </div>
);

export const SyncStatusPill: React.FC = () => {
  const { isOnline } = useApp();
  const { cloudConfigured, user, syncState, syncNow } = useAuth();

  if (!isOnline) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
        <CloudOff className="h-3.5 w-3.5" />
        Offline — saved on device
      </span>
    );
  }

  if (!cloudConfigured || !user) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        <Cloud className="h-3.5 w-3.5 text-teal-500" />
        Saved on this device
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void syncNow()}
      className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
      title="Click to sync now"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
      {syncState === 'syncing'
        ? 'Synchronizing...'
        : syncState === 'error'
          ? 'Sync failed — Retry'
          : 'All changes saved'}
    </button>
  );
};

export const ProgressRing: React.FC<{
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  sublabel?: string;
}> = ({ percent, size = 120, strokeWidth = 10, color = '#4F46E5', label, sublabel }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.45s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-extrabold">{label ?? `${Math.round(clamped)}%`}</span>
        {sublabel && <span className="text-[11px] text-slate-500 dark:text-slate-400">{sublabel}</span>}
      </div>
    </div>
  );
};

export const AccessibleBarChart: React.FC<{
  data: { label: string; value: number; color?: string; hint?: string }[];
  unit?: string;
  height?: number;
}> = ({ data, unit = '', height = 140 }) => {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="w-full">
      <div className="flex items-end justify-between gap-2" style={{ height }}>
        {data.map((d) => {
          const pct = Math.max(4, Math.round((d.value / max) * 100));
          return (
            <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {d.value}
                {unit}
              </span>
              <div
                className="w-full max-w-10 rounded-t-lg transition-all duration-300 hover:brightness-110"
                style={{
                  height: `${pct}%`,
                  background: d.color
                    ? `linear-gradient(180deg, ${d.color}, ${d.color}b3)`
                    : 'linear-gradient(180deg, #6366f1, #818cf8)',
                  boxShadow: `0 10px 20px -14px ${d.color || '#4F46E5'}`,
                }}
                title={d.hint ?? `${d.label}: ${d.value}${unit}`}
                role="img"
                aria-label={`${d.label}: ${d.value}${unit}`}
              />
              <span className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                {d.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-lg p-6">
          <div className="sk-card p-6 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
            <h2 className="mt-3 text-xl font-bold">Something went wrong</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your local data remains safely stored in IndexedDB.
            </p>
            <p className="mt-2 rounded-lg bg-slate-100 p-2 font-mono text-xs text-red-600 dark:bg-slate-900 dark:text-red-400">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-11 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Reload StudentKit
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
