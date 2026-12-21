import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUp, Download, LayoutDashboard, ShieldCheck, Sparkles, WifiOff } from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { useTimeTravel } from '@/context/TimeTravelContext';
import { MultiUiShowcase } from '@/components/explore/MultiUiShowcase';
import { RollingCylinderExplorer } from '@/components/explore/RollingCylinderExplorer';
import { PwaInstallModal } from '@/components/common/PwaInstallModal';
import { BrandLogo } from '@/components/common/BrandLogo';
import { ToolIcon } from '@/components/layout/AppShell';

export const ExplorePage: React.FC = () => {
  const { isInstalledStandalone, canNativeInstall, triggerInstallPrompt, consumeExploreScroll } =
    useApp();
  const { launchTool } = useTimeTravel();
  const navigate = useNavigate();

  const [installOpen, setInstallOpen] = useState(false);
  const cylinderRef = useRef<HTMLDivElement | null>(null);

  // Restore scroll position when returning from an internal tool
  useEffect(() => {
    const saved = consumeExploreScroll();
    if (saved) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: saved.y, behavior: 'auto' });
      });
    }
  }, [consumeExploreScroll]);

  const scrollToCylinder = () => {
    if (cylinderRef.current) {
      cylinderRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleInstall = async () => {
    if (canNativeInstall) {
      await triggerInstallPrompt();
    } else {
      setInstallOpen(true);
    }
  };

  return (
    <div className="relative">
      {/* 1. Opening Multi-UI Variety Showcase Hero (all 10 tools + diverse live UIs in one place) */}
      <MultiUiShowcase
        onEnterCylinder={scrollToCylinder}
        onOpenInstall={() => void handleInstall()}
      />

      {/* 2. Dual-Axis 3D Helical Rolling Cylinder Explorer */}
      <RollingCylinderExplorer sectionRef={cylinderRef} />

      {/* 3. Rich Command Footer & Quick Time-Travel Index */}
      <footer className="relative border-t border-slate-200/80 bg-white/70 py-16 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#060914]/90">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3">
                <BrandLogo size={40} />
                <div>
                  <h2 className="font-display text-xl font-extrabold tracking-tight">StudentKit</h2>
                  <p className="text-xs font-medium text-indigo-600 dark:text-cyan-300">
                    Study Smarter. Achieve More.
                  </p>
                </div>
              </div>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Ten essential academic and productivity tools united inside one private,
                offline-ready Progressive Web App with zero logins required.
              </p>

              <div className="mt-5 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> 100% Client-Side
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-indigo-700 dark:text-indigo-300">
                  <WifiOff className="h-3.5 w-3.5" /> Offline Ready PWA
                </span>
              </div>

              <div className="mt-6 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-xs font-bold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-500"
                >
                  <LayoutDashboard className="h-4 w-4" /> Open Dashboard
                </button>
                {!isInstalledStandalone && (
                  <button
                    type="button"
                    onClick={() => void handleInstall()}
                    className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-4 text-xs font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <Download className="h-4 w-4" /> Install App
                  </button>
                )}
              </div>
            </div>

            {/* Quick Time-Travel Launch Grid */}
            <div className="lg:col-span-8">
              <p className="mb-4 inline-flex items-center gap-1.5 font-mono text-xs font-bold tracking-widest text-slate-500 uppercase dark:text-slate-400">
                <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
                Instant Time-Travel Launch Directory
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {TOOLS_META.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => launchTool(tool.id)}
                    className="sk-glass group flex flex-col items-start gap-2 rounded-2xl p-3 text-left transition hover:-translate-y-0.5 hover:border-indigo-400/70"
                  >
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow-sm transition group-hover:scale-110"
                      style={{ backgroundColor: tool.accentHex }}
                    >
                      <ToolIcon toolId={tool.id} className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-mono text-[10px] font-bold text-slate-400">{tool.number}</p>
                      <p className="text-xs font-bold leading-tight">{tool.shortName}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-200/70 pt-6 text-xs text-slate-500 dark:border-slate-800/80 dark:text-slate-400 sm:flex-row">
            <p>© {new Date().getFullYear()} StudentKit · Built for faster, smarter student life.</p>
            <div className="flex items-center gap-4">
              <Link to="/tools" className="font-semibold hover:text-indigo-500">All Tools</Link>
              <Link to="/settings" className="font-semibold hover:text-indigo-500">Settings & Backup</Link>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-3 py-1 font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <ArrowUp className="h-3.5 w-3.5" /> Top
              </button>
            </div>
          </div>
        </div>
      </footer>

      <PwaInstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
};
