import React, { useState } from 'react';
import { Cloud, LogOut, RefreshCw, ShieldAlert, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useApp } from '@/context/AppContext';
import { clearAllWorkspaceData } from '@/db/database';

export const AuthPage: React.FC = () => {
  const {
    cloudConfigured,
    user,
    syncState,
    lastSyncedAt,
    cloudExpiresAt,
    pendingSync,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signOut,
    syncNow,
    pullCloudSnapshot,
  } = useAuth();
  const { preferences, updatePrefs, pushToast, confirm } = useApp();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [transferPrompt, setTransferPrompt] = useState(false);

  if (!cloudConfigured) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <div className="sk-card p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold">Guest Mode Active</h1>
              <p className="text-xs text-slate-500">100% local IndexedDB storage</p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Optional cloud synchronization is not configured on this deployment (no{' '}
            <code>VITE_SUPABASE_URL</code> / <code>VITE_SUPABASE_ANON_KEY</code> environment variables).
          </p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            All 10 tools work completely free and offline in Guest Mode. You can transfer your workspace
            between devices anytime using JSON Backup &amp; Restore in Settings.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/settings"
              className="inline-flex min-h-11 items-center rounded-xl bg-indigo-600 px-5 text-xs font-bold text-white"
            >
              Go to Backup &amp; Settings
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-5 text-xs font-semibold dark:border-slate-700"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const res =
      mode === 'signin'
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password, name);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (mode === 'signup') {
      setTransferPrompt(true);
    } else {
      const pulled = await pullCloudSnapshot();
      if (pulled.expired) {
        pushToast({
          title: 'Previous cloud data expired after 2 months of inactivity',
          variant: 'warning',
        });
      } else {
        pushToast({ title: 'Signed in & synchronized', variant: 'success' });
      }
    }
  };

  if (user) {
    return (
      <div className="mx-auto max-w-xl space-y-5">
        {transferPrompt && (
          <div className="sk-card border-indigo-400 p-5">
            <h2 className="text-base font-bold">Transfer existing Guest data to your new account?</h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Choose whether to upload your current device workspace or start fresh.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  await syncNow();
                  setTransferPrompt(false);
                  pushToast({ title: 'Guest data synced to your account', variant: 'success' });
                }}
                className="min-h-10 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white"
              >
                Transfer &amp; Sync My Data
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllWorkspaceData(false);
                  await syncNow();
                  setTransferPrompt(false);
                }}
                className="min-h-10 rounded-xl border border-slate-300 px-4 text-xs font-semibold dark:border-slate-700"
              >
                Start Fresh Account
              </button>
            </div>
          </div>
        )}

        <div className="sk-card space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="font-display text-xl font-extrabold">
                {preferences.studentName || user.email}
              </h1>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {syncState}
            </span>
          </div>

          <div className="grid gap-2 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-900 sm:grid-cols-2">
            <div>
              <span className="text-slate-500">Last Synced</span>
              <p className="font-bold">{lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Not yet'}</p>
            </div>
            <div>
              <span className="text-slate-500">Cloud Retention Expiry</span>
              <p className="font-bold">
                {cloudExpiresAt ? new Date(cloudExpiresAt).toLocaleDateString() : '2 months from activity'}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={preferences.syncResumesToCloud}
                onChange={(e) => void updatePrefs({ syncResumesToCloud: e.target.checked })}
              />
              Include saved resumes in cloud sync
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={preferences.syncExpensesToCloud}
                onChange={(e) => void updatePrefs({ syncExpensesToCloud: e.target.checked })}
              />
              Include expense records in cloud sync
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => void syncNow()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white"
            >
              <RefreshCw className="h-4 w-4" /> Sync Now
            </button>
            <button
              type="button"
              onClick={async () => {
                if (pendingSync) {
                  const ok = await confirm({
                    title: 'Unsynchronized changes pending',
                    description: 'Sign out anyway? Unsynced local changes will be cleared from this shared browser.',
                    confirmLabel: 'Sign Out',
                    destructive: true,
                  });
                  if (!ok) return;
                }
                await signOut(false);
                pushToast({ title: 'Signed out safely', variant: 'info' });
              }}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 text-xs font-bold dark:border-slate-700"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="sk-card p-6 sm:p-8">
        <div className="flex items-center gap-2.5">
          <Cloud className="h-6 w-6 text-indigo-600" />
          <h1 className="font-display text-xl font-extrabold">
            {mode === 'signin' ? 'Sign In to StudentKit' : 'Create Free Account'}
          </h1>
        </div>

        <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3">
          {mode === 'signup' && (
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
            />
          )}
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
          />
          <input
            required
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
          />

          {errorMsg && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-red-600">
              <ShieldAlert className="h-4 w-4" /> {errorMsg}
            </p>
          )}

          <button
            type="submit"
            className="min-h-11 w-full rounded-xl bg-indigo-600 text-sm font-bold text-white hover:bg-indigo-700"
          >
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="mt-3 min-h-11 w-full rounded-xl border border-slate-300 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Continue with Google
        </button>

        <div className="mt-4 text-center text-xs">
          <button
            type="button"
            onClick={() => setMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
            className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {mode === 'signin' ? 'Need an account? Register free' : 'Already have an account? Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
};
