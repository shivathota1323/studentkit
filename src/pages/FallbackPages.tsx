import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, LayoutDashboard, WifiOff, AlertTriangle } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export const NotFoundPage: React.FC = () => (
  <div className="mx-auto my-12 max-w-md text-center">
    <div className="sk-card p-8">
      <p className="text-4xl font-extrabold text-indigo-600">404</p>
      <h1 className="mt-2 text-xl font-bold">Page Not Found</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        That StudentKit route doesn&apos;t exist. Jump back to your dashboard or Explore 3D view.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link
          to="/dashboard"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white"
        >
          <LayoutDashboard className="h-4 w-4" /> Dashboard
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-xs font-semibold dark:border-slate-700"
        >
          <Compass className="h-4 w-4" /> Explore
        </Link>
      </div>
    </div>
  </div>
);

export const OfflineFallbackPage: React.FC = () => (
  <div className="mx-auto my-12 max-w-md text-center">
    <div className="sk-card p-8">
      <WifiOff className="mx-auto h-10 w-10 text-amber-500" />
      <h1 className="mt-3 text-xl font-bold">You are currently offline</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        All cached StudentKit tools still save locally to IndexedDB. Cloud sync will resume once internet returns.
      </p>
      <Link
        to="/dashboard"
        className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white"
      >
        Open Local Dashboard
      </Link>
    </div>
  </div>
);

export const GuestExpiredBanner: React.FC = () => {
  const { guestExpiredNotice, dismissGuestExpiredNotice } = useApp();
  if (!guestExpiredNotice) return null;

  return (
    <div
      className="fixed inset-x-4 top-20 z-50 mx-auto max-w-xl rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-xl dark:border-amber-800 dark:bg-amber-950"
      role="alert"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">Previous guest workspace expired after 2 months of inactivity</p>
            <p className="mt-1">
              In accordance with StudentKit&apos;s two-month inactivity policy, expired guest data was cleared and a fresh workspace has started. You can import a previously downloaded JSON backup in Settings.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={dismissGuestExpiredNotice}
          className="rounded-lg bg-amber-200 px-2.5 py-1 text-xs font-bold text-amber-900 dark:bg-amber-900 dark:text-amber-100"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
};
