import React, { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Calendar,
  Compass,
  Download,
  FileText,
  GraduationCap,
  Grid,
  Home,
  LayoutDashboard,
  Menu,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
  User,
  UserCheck,
  Volume2,
  VolumeX,
  Wallet,
  Clock,
  FileUser,
} from 'lucide-react';
import { TOOL_BY_ID, TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useTimeTravel } from '@/context/TimeTravelContext';
import type { ToolId } from '@/types';
import { BrandLogo } from '@/components/common/BrandLogo';
import { SyncStatusPill } from '@/components/common/CommonUI';
import { PwaInstallModal } from '@/components/common/PwaInstallModal';
import { formatTimerDisplay } from '@/utils/timer';

const TOOL_ICONS: Record<ToolId, React.ComponentType<{ className?: string }>> = {
  planner: Calendar,
  exams: Clock,
  focus: Timer,
  attendance: UserCheck,
  cgpa: GraduationCap,
  flashcards: BookOpen,
  math: Calculator,
  pdf: FileText,
  resume: FileUser,
  expenses: Wallet,
};

export const ToolIcon: React.FC<{ toolId: ToolId; className?: string }> = ({ toolId, className }) => {
  const Icon = TOOL_ICONS[toolId] ?? Sparkles;
  return <Icon className={className} />;
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    preferences,
    updatePrefs,
    setCommandPaletteOpen,
    setQuickAddOpen,
    isInstalledStandalone,
    needRefresh,
    applyAppUpdate,
    timerState,
    remainingSeconds,
  } = useApp();
  const { cloudConfigured, user } = useAuth();
  const { launchTool, replayPortal } = useTimeTravel();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const isExplore = location.pathname === '/';
  const activeTool = TOOLS_META.find((t) => location.pathname.startsWith(t.route));

  const toggleTheme = () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    void updatePrefs({ theme: isDarkNow ? 'light' : 'dark' });
  };

  const toggleSound = () => {
    void updatePrefs({ soundEnabled: !preferences.soundEnabled });
  };

  const handleBackToExplore = () => {
    navigate('/');
  };

  // Explore Mode renders its own sleek top bar + full-bleed 3D scroll experience
  if (isExplore) {
    return (
      <div className="min-h-dvh">
        <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/80 backdrop-blur-md dark:border-slate-800/70 dark:bg-[#080B14]/80">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link to="/" className="flex items-center gap-2.5">
              <BrandLogo size={34} />
              <span className="font-display text-lg font-extrabold tracking-tight">StudentKit</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
              <NavLink
                to="/"
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`
                }
              >
                Explore
              </NavLink>
              <NavLink
                to="/dashboard"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Dashboard
              </NavLink>
              <NavLink
                to="/tools"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                All Tools
              </NavLink>
              <NavLink
                to="/settings"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Settings
              </NavLink>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Search StudentKit (Ctrl+K)"
                className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800 sm:inline">
                  Ctrl+K
                </kbd>
              </button>

              {!isInstalledStandalone && (
                <button
                  type="button"
                  onClick={() => setInstallModalOpen(true)}
                  className="hidden min-h-10 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300 sm:inline-flex"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install App
                </button>
              )}

              <button
                type="button"
                onClick={toggleSound}
                aria-label={preferences.soundEnabled ? 'Mute warp sound effects' : 'Enable warp sound effects'}
                title={preferences.soundEnabled ? 'Sound FX: ON' : 'Sound FX: OFF'}
                className={`flex min-h-10 min-w-10 items-center justify-center rounded-xl border transition ${
                  preferences.soundEnabled
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {preferences.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Sun className="hidden h-4 w-4 dark:block" />
                <Moon className="block h-4 w-4 dark:hidden" />
              </button>

              <Link
                to={cloudConfigured || user ? '/auth' : '/dashboard'}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {user ? (
                  <>
                    <User className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Account</span>
                  </>
                ) : cloudConfigured ? (
                  'Sign In'
                ) : (
                  'Dashboard'
                )}
              </Link>
            </div>
          </div>
        </header>

        <main className="pb-20 md:pb-0">{children}</main>
        <MobileBottomNav />
        <PwaInstallModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
      </div>
    );
  }

  // Productivity Mode & Internal Tool Shell
  return (
    <div className="flex min-h-dvh bg-[var(--sk-bg)]">
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 flex-col border-r border-slate-200 bg-[var(--sk-surface)] transition-all duration-200 dark:border-slate-800 md:flex ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 dark:border-slate-800">
          <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <BrandLogo size={32} />
            {!sidebarCollapsed && (
              <span className="font-display truncate text-base font-extrabold">StudentKit</span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Dashboard</span>}
            </NavLink>
            <NavLink
              to="/"
              className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Compass className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Explore 3D</span>}
            </NavLink>
          </div>

          {(['Study', 'Academics', 'Utilities'] as const).map((group) => (
            <div key={group}>
              {!sidebarCollapsed && (
                <p className="mb-1.5 px-3 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  {group}
                </p>
              )}
              <div className="space-y-0.5">
                {TOOLS_META.filter((t) => t.category === group).map((tool) => {
                  const isActive = location.pathname.startsWith(tool.route);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        if (!isActive) launchTool(tool.id);
                      }}
                      title={tool.name}
                      className={`flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium transition ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <ToolIcon toolId={tool.id} className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span className="truncate">{tool.shortName}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1 border-t border-slate-200 p-3 dark:border-slate-800">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`
            }
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Settings</span>}
          </NavLink>
          <NavLink
            to="/auth"
            className={({ isActive }) =>
              `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`
            }
          >
            <User className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>{user ? 'Profile' : 'Account'}</span>}
          </NavLink>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {needRefresh && (
          <div className="no-print flex items-center justify-between gap-3 bg-indigo-600 px-4 py-2 text-xs font-medium text-white">
            <span>A new version of StudentKit is ready.</span>
            <button
              type="button"
              onClick={applyAppUpdate}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-indigo-700"
            >
              <RefreshCw className="h-3 w-3" /> Update Now
            </button>
          </div>
        )}

        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200 bg-[var(--sk-surface)]/90 px-4 py-2.5 backdrop-blur-md dark:border-slate-800 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            {activeTool ? (
              <button
                type="button"
                onClick={handleBackToExplore}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-semibold hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Back to StudentKit</span>
                <span className="sm:hidden">Back</span>
              </button>
            ) : (
              <Link to="/dashboard" className="flex items-center gap-2 md:hidden">
                <BrandLogo size={28} />
                <span className="font-display text-sm font-bold">StudentKit</span>
              </Link>
            )}

            {activeTool && (
              <div className="hidden items-center gap-2 pl-2 sm:flex">
                <span className="text-xs font-bold" style={{ color: activeTool.accentHex }}>
                  {activeTool.number}
                </span>
                <span className="truncate text-sm font-bold">{activeTool.name}</span>
                <button
                  type="button"
                  onClick={() => replayPortal(activeTool.id)}
                  title="Replay Time-Travel cinematic animation"
                  className="ml-1 inline-flex items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[10px] font-bold text-indigo-700 transition hover:bg-indigo-600 hover:text-white dark:text-cyan-300"
                >
                  <Sparkles className="h-3 w-3" />
                  Replay Warp
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {timerState.running && (
              <Link
                to="/tools/focus"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-xs font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
              >
                <Timer className="h-3.5 w-3.5 animate-pulse" />
                {formatTimerDisplay(remainingSeconds)}
              </Link>
            )}

            <div className="hidden lg:block">
              <SyncStatusPill />
            </div>

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Global search"
              className="flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Quick Add"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Quick Add</span>
            </button>

            {!isInstalledStandalone && (
              <button
                type="button"
                onClick={() => setInstallModalOpen(true)}
                aria-label="Install StudentKit App"
                className="hidden min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-medium hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800 sm:inline-flex"
              >
                <Download className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleSound}
              aria-label={preferences.soundEnabled ? 'Mute warp sound effects' : 'Enable warp sound effects'}
              title={preferences.soundEnabled ? 'Sound FX: ON' : 'Sound FX: OFF'}
              className={`flex min-h-10 min-w-10 items-center justify-center rounded-xl border transition ${
                preferences.soundEnabled
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                  : 'border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {preferences.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Sun className="hidden h-4 w-4 dark:block" />
              <Moon className="block h-4 w-4 dark:hidden" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-8">
          {children}
        </main>
      </div>

      <MobileBottomNav />
      <PwaInstallModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
    </div>
  );
};

const MobileBottomNav: React.FC = () => {
  const { launchTool } = useTimeTravel();
  const location = useLocation();
  const navItems: { to: string; label: string; Icon: React.ComponentType<{ className?: string }>; toolId?: ToolId }[] = [
    { to: '/dashboard', label: 'Home', Icon: Home },
    { to: '/tools/planner', label: 'Planner', Icon: Calendar, toolId: 'planner' },
    { to: '/tools/focus', label: 'Focus', Icon: Timer, toolId: 'focus' },
    { to: '/tools', label: 'All Tools', Icon: Grid },
    { to: '/settings', label: 'Settings', Icon: Settings },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="no-print sk-safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-[var(--sk-surface)]/95 backdrop-blur-md dark:border-slate-800 md:hidden"
    >
      {navItems.map(({ to, label, Icon, toolId }) => {
        if (toolId) {
          const isActive = location.pathname.startsWith(to);
          return (
            <button
              key={to}
              type="button"
              onClick={() => {
                if (!isActive) launchTool(toolId);
              }}
              className={`flex min-h-13 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          );
        }
        return (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex min-h-13 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-medium ${
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
};

export function getToolTitle(id: ToolId): string {
  return TOOL_BY_ID[id]?.name ?? id;
}
