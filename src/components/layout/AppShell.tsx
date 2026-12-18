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
  Wallet,
  Clock,
  FileUser,
} from 'lucide-react';
import { TOOL_BY_ID, TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import type { ToolId } from '@/types';
import { BrandLogo } from '@/components/common/BrandLogo';
import { SyncStatusPill } from '@/components/common/CommonUI';
import { PwaInstallModal } from '@/components/common/PwaInstallModal';
import { formatTimerDisplay } from '@/utils/timer';
import { useFnScroll3d } from '@/utils/scroll3d';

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

const navLinkClass = (isActive: boolean, collapsed = false) =>
  `relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-200 ${
    isActive
      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_10px_22px_-14px_rgba(79,70,229,0.9)]'
      : 'text-slate-700 hover:bg-white/80 hover:shadow-[0_8px_18px_-16px_rgba(15,23,42,0.5)] dark:text-slate-300 dark:hover:bg-slate-800/70'
  } ${collapsed ? 'justify-center px-0' : ''}`;

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useFnScroll3d();

  const isExplore = location.pathname === '/';
  const activeTool = TOOLS_META.find((t) => location.pathname.startsWith(t.route));

  const toggleTheme = () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    void updatePrefs({ theme: isDarkNow ? 'light' : 'dark' });
  };

  const handleBackToExplore = () => {
    navigate('/');
  };

  // Explore Mode renders its own sleek top bar + full-bleed 3D scroll experience
  if (isExplore) {
    return (
      <div className="min-h-dvh">
        <div aria-hidden="true" className="fn-topbar" />
        <header className="sk-glass sticky top-0 z-40 border-b border-white/40 dark:border-slate-800/60">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link to="/" className="group flex items-center gap-2.5">
              <span className="transition-transform duration-300 group-hover:-translate-y-0.5">
                <BrandLogo size={34} />
              </span>
              <span className="font-display text-lg font-extrabold tracking-tight">
                Student<span className="sk-grad-text">Kit</span>
              </span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
              <NavLink
                to="/"
                className={({ isActive }) =>
                  `rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_10px_22px_-14px_rgba(79,70,229,0.9)]'
                      : 'text-slate-600 hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`
                }
              >
                Explore
              </NavLink>
              <NavLink
                to="/dashboard"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Dashboard
              </NavLink>
              <NavLink
                to="/tools"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                All Tools
              </NavLink>
              <NavLink
                to="/settings"
                className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Settings
              </NavLink>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Search StudentKit (Ctrl+K)"
                className="sk-btn-ghost min-h-10 rounded-xl px-3 text-xs"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden rounded-md bg-slate-100/80 px-1.5 py-0.5 text-[10px] dark:bg-slate-800 sm:inline">
                  Ctrl+K
                </kbd>
              </button>

              {!isInstalledStandalone && (
                <button
                  type="button"
                  onClick={() => setInstallModalOpen(true)}
                  className="hidden min-h-10 items-center gap-1.5 rounded-xl border border-teal-300/60 bg-teal-50/80 px-3 text-xs font-bold text-teal-700 backdrop-blur-md transition hover:bg-teal-100 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300 sm:inline-flex"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install App
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="sk-btn-ghost flex min-h-10 min-w-10 rounded-xl"
              >
                <Sun className="hidden h-4 w-4 dark:block" />
                <Moon className="block h-4 w-4 dark:hidden" />
              </button>

              <Link
                to={cloudConfigured || user ? '/auth' : '/dashboard'}
                className="sk-btn-primary min-h-10 rounded-xl px-3.5 text-xs"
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

        <main className="pb-20 lg:pb-0">{children}</main>
        <MobileBottomNav breakpoint="lg" />
        <PwaInstallModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
      </div>
    );
  }

  // Productivity Mode & Internal Tool Shell
  return (
    <div className="flex min-h-dvh bg-[var(--sk-bg)]">
      <div aria-hidden="true" className="fn-topbar" />
      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 flex-col border-r border-slate-200/80 bg-[var(--sk-surface)] backdrop-blur-xl transition-all duration-300 dark:border-slate-800/80 md:flex ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {/* Brand */}
        <div className="relative flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -left-10 h-28 w-36 rounded-full bg-gradient-to-br from-indigo-500/25 to-cyan-500/20 blur-2xl"
          />
          <Link to="/dashboard" className="relative flex items-center gap-2.5 overflow-hidden">
            <BrandLogo size={32} />
            {!sidebarCollapsed && (
              <span className="font-display truncate text-base font-extrabold tracking-tight">
                Student<span className="sk-grad-text">Kit</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="relative rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          <div className="space-y-1">
            <NavLink to="/dashboard" className={({ isActive }) => navLinkClass(isActive, sidebarCollapsed)}>
              <LayoutDashboard className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Dashboard</span>}
            </NavLink>
            <NavLink to="/" className={({ isActive }) => navLinkClass(isActive, sidebarCollapsed)}>
              <Compass className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span>Explore 3D</span>}
            </NavLink>
          </div>

          {(['Study', 'Academics', 'Utilities'] as const).map((group) => (
            <div key={group}>
              {!sidebarCollapsed && (
                <p className="mb-1.5 flex items-center gap-2 px-3 text-[11px] font-extrabold tracking-[0.14em] text-slate-400 uppercase dark:text-slate-500">
                  <span className="h-px w-4 bg-gradient-to-r from-indigo-500/70 to-transparent" />
                  {group}
                </p>
              )}
              <div className="space-y-0.5">
                {TOOLS_META.filter((t) => t.category === group).map((tool) => (
                  <NavLink
                    key={tool.id}
                    to={tool.route}
                    title={tool.name}
                    className={({ isActive }) =>
                      `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_10px_22px_-14px_rgba(79,70,229,0.9)]'
                          : 'text-slate-700 hover:bg-white/80 hover:shadow-[0_8px_18px_-16px_rgba(15,23,42,0.5)] dark:text-slate-300 dark:hover:bg-slate-800/70'
                      } ${sidebarCollapsed ? 'justify-center px-0' : ''}`
                    }
                  >
                    <ToolIcon toolId={tool.id} className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span className="truncate">{tool.shortName}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-1 border-t border-slate-200/80 p-3 dark:border-slate-800/80">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_10px_22px_-14px_rgba(79,70,229,0.9)]'
                  : 'text-slate-700 hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`
            }
          >
            <Settings className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Settings</span>}
          </NavLink>
          <NavLink
            to="/auth"
            className={({ isActive }) =>
              `flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_10px_22px_-14px_rgba(79,70,229,0.9)]'
                  : 'text-slate-700 hover:bg-white/80 dark:text-slate-300 dark:hover:bg-slate-800'
              } ${sidebarCollapsed ? 'justify-center px-0' : ''}`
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
          <div className="no-print flex items-center justify-between gap-3 bg-gradient-to-r from-indigo-600 via-violet-600 to-cyan-600 px-4 py-2 text-xs font-medium text-white">
            <span>A new version of StudentKit is ready.</span>
            <button
              type="button"
              onClick={applyAppUpdate}
              className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2.5 py-1 font-semibold text-indigo-700"
            >
              <RefreshCw className="h-3 w-3" /> Update Now
            </button>
          </div>
        )}

        <header className="no-print sk-glass sticky top-0 z-30 border-b border-white/40 px-4 py-2.5 dark:border-slate-800/60 sm:px-6">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {activeTool ? (
                <button
                  type="button"
                  onClick={handleBackToExplore}
                  className="sk-btn-ghost min-h-10 rounded-xl px-3 text-xs"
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
                  <span
                    className="sk-number-pill"
                    style={{ ['--accent' as string]: activeTool.accentHex }}
                  >
                    {activeTool.number}
                  </span>
                  <span className="truncate text-sm font-bold">{activeTool.name}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {timerState.running && (
                <Link
                  to="/tools/focus"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-emerald-50 px-3 text-xs font-bold text-emerald-700 shadow-[0_10px_22px_-16px_rgba(16,185,129,0.9)] dark:bg-emerald-950/60 dark:text-emerald-300"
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
                className="sk-btn-ghost min-h-10 rounded-xl px-3 text-xs"
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Search</span>
              </button>

              <button
                type="button"
                onClick={() => setQuickAddOpen(true)}
                aria-label="Quick Add"
                className="sk-btn-primary min-h-10 rounded-xl px-3 text-xs"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">Quick Add</span>
              </button>

              {!isInstalledStandalone && (
                <button
                  type="button"
                  onClick={() => setInstallModalOpen(true)}
                  aria-label="Install StudentKit App"
                  className="sk-btn-ghost hidden min-h-10 rounded-xl px-3 sm:inline-flex"
                >
                  <Download className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="sk-btn-ghost flex min-h-10 min-w-10 rounded-xl"
              >
                <Sun className="hidden h-4 w-4 dark:block" />
                <Moon className="block h-4 w-4 dark:hidden" />
              </button>
            </div>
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

const MobileBottomNav: React.FC<{ breakpoint?: 'md' | 'lg' }> = ({ breakpoint = 'md' }) => {
  const navItems = [
    { to: '/dashboard', label: 'Home', Icon: Home },
    { to: '/tools/planner', label: 'Planner', Icon: Calendar },
    { to: '/tools/focus', label: 'Focus', Icon: Timer },
    { to: '/tools', label: 'All Tools', Icon: Grid },
    { to: '/settings', label: 'Settings', Icon: Settings },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className={`no-print sk-safe-bottom sk-glass fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/50 dark:border-slate-800/60 ${
        breakpoint === 'lg' ? 'lg:hidden' : 'md:hidden'
      }`}
    >
      {navItems.map(({ to, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `relative flex min-h-13 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold transition-colors ${
              isActive
                ? 'text-indigo-600 dark:text-indigo-300'
                : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400 shadow-[0_0_10px_rgba(99,102,241,0.9)]"
                />
              )}
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};

export function getToolTitle(id: ToolId): string {
  return TOOL_BY_ID[id]?.name ?? id;
}
