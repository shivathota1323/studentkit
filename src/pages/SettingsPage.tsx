import React, { useState } from 'react';
import {
  BatteryCharging,
  Download,
  HelpCircle,
  Lock,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { SUPPORTED_CURRENCIES, TOOLS_META } from '@/constants/tools';
import {
  clearAllWorkspaceData,
  exportAllDataAsBackup,
  resetToolData,
  restoreFromBackup,
} from '@/db/database';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import type {
  DateFormatOption,
  StartupScreen,
  StudentKitBackup,
  ThemeMode,
  ToolId,
  VisualQualityMode,
} from '@/types';
import { downloadTextFile, validateBackupPayload } from '@/utils/backup';
import { PwaInstallModal } from '@/components/common/PwaInstallModal';

export const SettingsPage: React.FC = () => {
  const { preferences, updatePrefs, pushToast, confirm, isInstalledStandalone } = useApp();
  const { cloudConfigured, user, lastSyncedAt, cloudExpiresAt, deleteAccount } = useAuth();
  const [installOpen, setInstallOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<{
    backup: StudentKitBackup;
    summary: NonNullable<ReturnType<typeof validateBackupPayload>['summary']>;
  } | null>(null);
  const [resetToolChoice, setResetToolChoice] = useState<ToolId>('planner');

  const handleExportBackup = async () => {
    const backup = await exportAllDataAsBackup();
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`studentkit-backup-${dateStamp}.json`, JSON.stringify(backup, null, 2));
    pushToast({ title: 'Full JSON backup downloaded', variant: 'success' });
  };

  const handleBackupFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const res = validateBackupPayload(parsed);
      if (!res.valid || !res.backup || !res.summary) {
        pushToast({ title: res.error || 'Invalid backup file', variant: 'error' });
        return;
      }
      setImportPreview({ backup: res.backup, summary: res.summary });
    } catch {
      pushToast({ title: 'Could not parse JSON backup file', variant: 'error' });
    }
  };

  const confirmRestoreBackup = async () => {
    if (!importPreview) return;
    await restoreFromBackup(importPreview.backup);
    setImportPreview(null);
    pushToast({ title: 'Backup restored! Reloading workspace...', variant: 'success' });
    setTimeout(() => window.location.reload(), 600);
  };

  const handleResetTool = async () => {
    const toolName = TOOLS_META.find((t) => t.id === resetToolChoice)?.name || resetToolChoice;
    const ok = await confirm({
      title: `Reset ${toolName}?`,
      description: `All local data stored for ${toolName} will be deleted.`,
      confirmLabel: 'Reset Tool',
      destructive: true,
    });
    if (!ok) return;
    await resetToolData(resetToolChoice);
    pushToast({ title: `Cleared ${toolName} data`, variant: 'info' });
  };

  const handleFullReset = async () => {
    const ok = await confirm({
      title: 'Reset Entire StudentKit Workspace?',
      description:
        'This clears all tasks, exams, attendance, GPA records, flashcards, resumes, expenses, and settings on this device.',
      confirmLabel: 'Delete Everything',
      destructive: true,
    });
    if (!ok) return;
    await clearAllWorkspaceData(true);
    pushToast({ title: 'Workspace reset complete', variant: 'info' });
    setTimeout(() => window.location.reload(), 500);
  };

  const effectiveExpiry = user && cloudExpiresAt ? cloudExpiresAt : preferences.guestExpiresAt;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Settings, Backup & Privacy</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Customize your profile, 3D visual performance, PWA installation, backups, and retention controls.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile & Academics */}
        <section className="sk-card space-y-4 p-5">
          <h2 className="text-base font-bold">Student Profile & Academic Defaults</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Student Name</label>
              <input
                value={preferences.studentName}
                onChange={(e) => void updatePrefs({ studentName: e.target.value })}
                placeholder="Your name"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Institution (optional)</label>
              <input
                value={preferences.institution}
                onChange={(e) => void updatePrefs({ institution: e.target.value })}
                placeholder="University / College"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Course / Degree</label>
              <input
                value={preferences.course}
                onChange={(e) => void updatePrefs({ course: e.target.value })}
                placeholder="e.g., B.Tech Computer Science"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Current Semester</label>
              <input
                value={preferences.currentSemester}
                onChange={(e) => void updatePrefs({ currentSemester: e.target.value })}
                placeholder="e.g., Semester 4"
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Attendance Target (%)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={preferences.defaultAttendanceTarget}
                onChange={(e) =>
                  void updatePrefs({ defaultAttendanceTarget: Math.min(100, Math.max(1, Number(e.target.value) || 75)) })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Daily Study Goal (min)</label>
              <input
                type="number"
                min={15}
                max={720}
                value={preferences.dailyStudyGoalMinutes}
                onChange={(e) =>
                  void updatePrefs({ dailyStudyGoalMinutes: Math.max(15, Number(e.target.value) || 180) })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Default Currency</label>
              <select
                value={preferences.currency}
                onChange={(e) => void updatePrefs({ currency: e.target.value })}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Date Format</label>
              <select
                value={preferences.dateFormat}
                onChange={(e) => void updatePrefs({ dateFormat: e.target.value as DateFormatOption })}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="MMM d, yyyy">Dec 15, 2026</option>
                <option value="dd/MM/yyyy">15/12/2026</option>
                <option value="MM/dd/yyyy">12/15/2026</option>
                <option value="yyyy-MM-dd">2026-12-15</option>
              </select>
            </div>
          </div>
        </section>

        {/* Appearance & 3D Performance */}
        <section className="sk-card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <BatteryCharging className="h-4 w-4 text-teal-500" />
            Appearance, 3D Quality & Battery Saver
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Theme</label>
              <select
                value={preferences.theme}
                onChange={(e) => void updatePrefs({ theme: e.target.value as ThemeMode })}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="system">System Default</option>
                <option value="light">Light Mode</option>
                <option value="dark">Dark Mode</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">3D & Animation Mode</label>
              <select
                value={preferences.visualQuality}
                onChange={(e) => void updatePrefs({ visualQuality: e.target.value as VisualQualityMode })}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="full-3d">Full 3D Experience</option>
                <option value="balanced">Balanced Animation</option>
                <option value="reduced-motion">Reduced Motion</option>
                <option value="battery-saver">Battery Saver (Lightweight Fallbacks)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Preferred Startup Screen</label>
              <select
                value={preferences.startupScreen}
                onChange={(e) => void updatePrefs({ startupScreen: e.target.value as StartupScreen })}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="explore">Explore 3D Homepage</option>
                <option value="dashboard">Productivity Dashboard</option>
                <option value="last-tool">Resume Last Used Tool</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Week Starts On</label>
              <select
                value={preferences.weekStartsOn}
                onChange={(e) => void updatePrefs({ weekStartsOn: Number(e.target.value) as 0 | 1 })}
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value={1}>Monday</option>
                <option value={0}>Sunday</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs">
            <label className="flex items-center gap-2 font-medium">
              <input
                type="checkbox"
                checked={preferences.soundEnabled}
                onChange={(e) => void updatePrefs({ soundEnabled: e.target.checked })}
              />
              Enable subtle completion sounds
            </label>
            {!isInstalledStandalone && (
              <button
                type="button"
                onClick={() => setInstallOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 font-bold text-white"
              >
                <Download className="h-4 w-4" /> Install PWA App
              </button>
            )}
          </div>
        </section>

        {/* Data Backup & Restore */}
        <section className="sk-card space-y-4 p-5">
          <h2 className="text-base font-bold">Data Backup & Device Transfer</h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Export your entire workspace as a validated JSON file on one device (e.g., laptop) and
            restore it on another (e.g., mobile) anytime.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-600 px-4 text-xs font-bold text-white hover:bg-teal-700"
            >
              <Download className="h-4 w-4" /> Export Backup (JSON)
            </button>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-300 px-4 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
              <Upload className="h-4 w-4" /> Import Backup
              <input type="file" accept=".json,application/json" onChange={handleBackupFileSelect} className="hidden" />
            </label>
          </div>

          {importPreview && (
            <div className="rounded-xl border border-indigo-300 bg-indigo-50/70 p-4 text-xs dark:border-indigo-900 dark:bg-indigo-950/40">
              <p className="font-bold">Backup Preview (Ready to Restore):</p>
              <p className="mt-1">
                {importPreview.summary.subjects} subjects · {importPreview.summary.tasks} tasks ·{' '}
                {importPreview.summary.exams} exams · {importPreview.summary.semesters} semesters ·{' '}
                {importPreview.summary.decks} decks · {importPreview.summary.resumes} resumes ·{' '}
                {importPreview.summary.transactions} transactions
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void confirmRestoreBackup()}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white"
                >
                  Confirm & Restore
                </button>
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold dark:border-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="mb-2 text-xs font-bold">Reset Individual Tool or Workspace</p>
            <div className="flex flex-wrap gap-2">
              <select
                value={resetToolChoice}
                onChange={(e) => setResetToolChoice(e.target.value as ToolId)}
                className="min-h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                {TOOLS_META.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleResetTool()}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-amber-400 px-3 text-xs font-bold text-amber-700 dark:text-amber-300"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Reset Tool
              </button>
              <button
                type="button"
                onClick={() => void handleFullReset()}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-rose-600 px-3 text-xs font-bold text-white"
              >
                <Trash2 className="h-3.5 w-3.5" /> Reset All Data
              </button>
            </div>
          </div>
        </section>

        {/* Retention Transparency & Privacy */}
        <section className="sk-card space-y-3 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Shield className="h-4 w-4 text-indigo-500" />
            Data Retention & Privacy Policy
          </h2>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-slate-900">
            <div>
              <span className="text-slate-500">Storage Mode</span>
              <p className="font-bold">
                {user && cloudConfigured ? 'Registered + Cloud Sync' : 'Guest (IndexedDB Local)'}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Last Active Date</span>
              <p className="font-bold">{new Date(preferences.lastGenuineActiveAt).toLocaleDateString()}</p>
            </div>
            <div>
              <span className="text-slate-500">Last Sync</span>
              <p className="font-bold">
                {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Local only'}
              </p>
            </div>
            <div>
              <span className="text-slate-500">Scheduled Data Expiry</span>
              <p className="font-bold text-amber-600 dark:text-amber-400">
                {new Date(effectiveExpiry).toLocaleDateString()}
              </p>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-500" />
              <span>
                StudentKit stores your data privately in your browser&apos;s IndexedDB. Clearing browser site data removes local storage unless backed up or synced.
              </span>
            </li>
            <li>
              • <strong>2-Month Inactivity Rule:</strong> Saved workspace data expires automatically after two calendar months without genuine foreground usage. Opening StudentKit resets the window.
            </li>
            <li>
              • Zero ads, zero third-party analytics trackers, and PDF files are never uploaded to any server.
            </li>
          </ul>

          {user && cloudConfigured && (
            <button
              type="button"
              onClick={async () => {
                const ok = await confirm({
                  title: 'Delete Cloud Account Data?',
                  description: 'Removes your cloud snapshots and signs you out.',
                  confirmLabel: 'Delete Account Data',
                  destructive: true,
                });
                if (ok) await deleteAccount();
              }}
              className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-red-400 px-3 text-xs font-bold text-red-600"
            >
              Delete Cloud Account Data
            </button>
          )}
        </section>
      </div>

      {/* Help & About */}
      <section className="sk-card p-5 text-xs text-slate-600 dark:text-slate-300">
        <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
          <HelpCircle className="h-4 w-4 text-indigo-500" />
          About StudentKit v1.0.0 & FAQ
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Do I need an account?</p>
            <p className="mt-1">No. Guest mode gives unrestricted offline access to all 10 tools.</p>
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">How do I transfer devices?</p>
            <p className="mt-1">Use Export Backup (JSON) above and Import Backup on your other device, or configure optional Supabase sync.</p>
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">Keyboard Shortcut</p>
            <p className="mt-1">Press <kbd className="rounded bg-slate-200 px-1.5 py-0.5 dark:bg-slate-800">Ctrl+K</kbd> or <kbd className="rounded bg-slate-200 px-1.5 py-0.5 dark:bg-slate-800">Cmd+K</kbd> anywhere for Global Search.</p>
          </div>
        </div>
      </section>

      <PwaInstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
};
