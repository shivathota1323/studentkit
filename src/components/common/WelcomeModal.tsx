import React from 'react';
import { Cloud, ShieldCheck, Sparkles, UserCheck, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { BrandLogo } from './BrandLogo';

export const WelcomeModal: React.FC = () => {
  const { preferences, ready, updatePrefs } = useApp();
  const { cloudConfigured, user } = useAuth();
  const navigate = useNavigate();

  if (!ready || preferences.welcomeDismissed || user) return null;

  const dismissAsGuest = async () => {
    await updatePrefs({ welcomeDismissed: true, onboardingCompleted: true });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-heading"
    >
      <div className="sk-card relative w-full max-w-lg p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={() => void dismissAsGuest()}
          aria-label="Close welcome message and continue as guest"
          className="absolute top-4 right-4 flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3.5">
          <BrandLogo size={46} />
          <div>
            <h2 id="welcome-heading" className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Welcome to StudentKit!
            </h2>
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
              Your studies. Your progress. Your choice.
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Explore all 10 student productivity tools completely free, without creating an account.
        </p>

        <div className="mt-5 grid gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <UserCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              Continue as a Guest (Instant Access)
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Your work is saved privately in this browser on this device. Export JSON backups anytime.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Cloud className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              {cloudConfigured ? 'Create a Free Account (Optional Sync)' : 'Optional Cloud Sync (Ready to Configure)'}
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {cloudConfigured
                ? 'Keep synchronized work after signing out and access it across your devices.'
                : 'Cloud sync is not configured on this instance yet. Guest mode works 100% offline, and you can connect Supabase anytime.'}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Retention Policy:</strong> Saved work expires automatically after{' '}
            <strong>two calendar months</strong> of inactivity. Downloadable backups stay under your control.
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => void dismissAsGuest()}
            className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Sparkles className="h-4 w-4" />
            Continue as Guest
          </button>

          {cloudConfigured && (
            <button
              type="button"
              onClick={async () => {
                await dismissAsGuest();
                navigate('/auth');
              }}
              className="min-h-11 flex-1 rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Create Free Account
            </button>
          )}
        </div>

        {cloudConfigured && (
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={async () => {
                await dismissAsGuest();
                navigate('/auth');
              }}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Already registered? Sign In
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
