import React from 'react';
import { CheckCircle2, Download, Laptop, Share, Smartphone, X } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { BrandLogo } from './BrandLogo';

export const PwaInstallModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { canNativeInstall, isInstalledStandalone, offlineReady, triggerInstallPrompt, pushToast } =
    useApp();

  if (!open) return null;

  const handleInstall = async () => {
    const res = await triggerInstallPrompt();
    if (res === 'accepted') {
      pushToast({ title: 'Installing StudentKit...', variant: 'success' });
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
    >
      <div className="sk-card relative w-full max-w-lg p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install instructions"
          className="absolute top-4 right-4 flex min-h-11 min-w-11 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3.5">
          <BrandLogo size={48} />
          <div>
            <h2 id="install-modal-title" className="text-xl font-bold">
              Install StudentKit App
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Works offline • Standalone window • Zero app-store fees
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {offlineReady
            ? 'Offline Ready: All cached tools and assets work without internet.'
            : 'Service worker caches all 10 tools automatically after loading.'}
        </div>

        {isInstalledStandalone ? (
          <p className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-200">
            StudentKit is already running as an installed app on this device.
          </p>
        ) : canNativeInstall ? (
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Download className="h-4 w-4" />
            Install StudentKit Now
          </button>
        ) : (
          <div className="mt-5 space-y-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Smartphone className="h-4 w-4 text-indigo-500" />
                Android (Chrome / Edge / Brave)
              </p>
              <p className="mt-1">
                Open the browser menu (⋮) and tap <strong>Install App</strong> or{' '}
                <strong>Add to Home Screen</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Share className="h-4 w-4 text-teal-500" />
                iPhone & iPad (Safari)
              </p>
              <p className="mt-1">
                Tap the <strong>Share</strong> button in Safari, scroll down, and tap{' '}
                <strong>Add to Home Screen</strong>.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <p className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                <Laptop className="h-4 w-4 text-sky-500" />
                Windows, macOS & Linux (Chrome / Edge)
              </p>
              <p className="mt-1">
                Click the <strong>Install StudentKit</strong> icon in the browser address bar or
                browser menu → <strong>Save and share → Install</strong>.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
