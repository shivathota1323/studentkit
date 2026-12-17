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
      <div
        className="sk-card sk-glass relative w-full max-w-lg overflow-hidden p-6 shadow-2xl sm:p-8"
        style={{ animation: 'sk-fade-up 0.55s cubic-bezier(0.22, 1, 0.36, 1) both' }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-48 w-64 rounded-full bg-gradient-to-br from-indigo-500/30 via-violet-500/20 to-cyan-500/25 blur-3xl"
        />
        <button
          type="button"
          onClick={() => void dismissAsGuest()}
          aria-label="Close welcome message and continue as guest"
          className="absolute top-4 right-4 flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative flex items-center gap-3.5">
          <span className="sk-float">
            <BrandLogo size={46} />
          </span>
          <div>
            <h2 id="welcome-heading" className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Welcome to StudentKit!
            </h2>
            <p className="text-sm font-semibold">
              <span className="sk-grad-text">Your studies. Your progress. Your choice.</span>
            </p>
          </div>
        </div>

        <p className="relative mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Explore all 10 student productivity tools completely free, without creating an account.
        </p>

        <div className="relative mt-5 grid gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-indigo-800">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="sk-icon-tile h-7 w-7" style={{ ['--accent' as string]: '#0D9488' }}>
                <UserCheck className="h-4 w-4" />
              </span>
              Continue as a Guest (Instant Access)
            </div>
            <p className="mt-1.5 pl-9 text-xs text-slate-600 dark:text-slate-400">
              Your work is saved privately in this browser on this device. Export JSON backups anytime.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900/60 dark:hover:border-indigo-800">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <span className="sk-icon-tile h-7 w-7" style={{ ['--accent' as string]: '#4F46E5' }}>
                <Cloud className="h-4 w-4" />
              </span>
              {cloudConfigured ? 'Create a Free Account (Optional Sync)' : 'Optional Cloud Sync (Ready to Configure)'}
            </div>
            <p className="mt-1.5 pl-9 text-xs text-slate-600 dark:text-slate-400">
              {cloudConfigured
                ? 'Keep synchronized work after signing out and access it across your devices.'
                : 'Cloud sync is not configured on this instance yet. Guest mode works 100% offline, and you can connect Supabase anytime.'}
            </p>
          </div>
        </div>

        <div className="relative mt-4 flex items-start gap-2 rounded-xl border border-amber-200/70 bg-amber-50/90 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Retention Policy:</strong> Saved work expires automatically after{' '}
            <strong>two calendar months</strong> of inactivity. Downloadable backups stay under your control.
          </span>
        </div>

        <div className="relative mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => void dismissAsGuest()}
            className="sk-btn-primary min-h-11 flex-1 px-5 py-2.5 text-sm"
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
              className="sk-btn-ghost min-h-11 flex-1 rounded-xl px-5 py-2.5 text-sm"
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
