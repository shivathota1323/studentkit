import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Move3d,
  Sparkles,
} from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { useTimeTravel } from '@/context/TimeTravelContext';
import { ExploreSceneCanvas } from '@/components/three/ExploreSceneCanvas';
import { ToolIcon } from '@/components/layout/AppShell';
import { playCylinderTick } from '@/utils/sound';
import { PORTAL_THEMES } from '@/components/cinematic/portalThemes';

const TOTAL = TOOLS_META.length;
const STEP_RAD = 0.62; // ~35.5° helical spacing per station

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export const RollingCylinderExplorer: React.FC<{
  sectionRef: React.RefObject<HTMLDivElement | null>;
}> = ({ sectionRef }) => {
  const { preferences } = useApp();
  const { launchTool } = useTimeTravel();

  const [displayProgress, setDisplayProgress] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const targetProgressRef = useRef(0);
  const smoothProgressRef = useRef(0);
  const lastTickIndexRef = useRef(0);
  const dragStartRef = useRef<{ x: number; y: number; scrollY: number } | null>(null);
  const [isWide, setIsWide] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  // Track viewport width for optimal cylinder radii
  useEffect(() => {
    const onResize = () => setIsWide(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Scroll the page smoothly to a specific cylinder station (0..9)
  const scrollToStation = useCallback(
    (index: number) => {
      const track = sectionRef.current;
      if (!track) return;
      const clampedIdx = clamp(index, 0, TOTAL - 1);
      const trackTop = track.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
      const targetY = trackTop + (clampedIdx / (TOTAL - 1)) * scrollable;
      window.scrollTo({ top: targetY, behavior: 'smooth' });
    },
    [sectionRef],
  );

  // Map native scroll position across the tall track -> continuous cylinder progress 0..9
  useEffect(() => {
    const computeTarget = () => {
      const track = sectionRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
      const raw = clamp(-rect.top / scrollable, 0, 1);
      targetProgressRef.current = raw * (TOTAL - 1);
    };

    window.addEventListener('scroll', computeTarget, { passive: true });
    window.addEventListener('resize', computeTarget, { passive: true });
    computeTarget();
    return () => {
      window.removeEventListener('scroll', computeTarget);
      window.removeEventListener('resize', computeTarget);
    };
  }, [sectionRef]);

  // Silky spring/lerp physics loop driving dual-axis 3D cylinder roll
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reduced =
      prefersReduced ||
      preferences.visualQuality === 'reduced-motion' ||
      preferences.visualQuality === 'battery-saver';

    let rafId = 0;
    const loop = () => {
      rafId = requestAnimationFrame(loop);
      const target = targetProgressRef.current;
      const current = smoothProgressRef.current;
      const next = reduced ? target : current + (target - current) * 0.1;
      smoothProgressRef.current = Math.abs(target - next) < 0.0008 ? target : next;

      setDisplayProgress((prev) =>
        Math.abs(prev - smoothProgressRef.current) > 0.0006 ? smoothProgressRef.current : prev,
      );

      const nearest = clamp(Math.round(smoothProgressRef.current), 0, TOTAL - 1);
      if (nearest !== lastTickIndexRef.current) {
        lastTickIndexRef.current = nearest;
        setActiveIndex(nearest);
        if (preferences.soundEnabled && !reduced) {
          // Only tick when user is actually inside the cylinder viewport
          const track = sectionRef.current;
          if (track) {
            const rect = track.getBoundingClientRect();
            if (rect.top <= 40 && rect.bottom >= window.innerHeight - 40) {
              playCylinderTick(preferences.soundVolume);
            }
          }
        }
      }
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [preferences.soundEnabled, preferences.soundVolume, preferences.visualQuality, sectionRef]);

  // Pointer drag-to-spin anywhere on the 3D cylinder stage
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY, scrollY: window.scrollY };
    setIsDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = dragStartRef.current.x - e.clientX;
    const dy = dragStartRef.current.y - e.clientY;
    // Both sideways AND vertical drag spin the rolling cylinder!
    const combined = dy * 1.8 + dx * 2.2;
    window.scrollTo({ top: dragStartRef.current.scrollY + combined, behavior: 'auto' });
  };

  const endDrag = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  // Keyboard navigation when focused inside the cylinder
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      scrollToStation(activeIndex + 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      scrollToStation(activeIndex - 1);
    }
  };

  const activeTool = TOOLS_META[activeIndex];
  const activePortalTheme = PORTAL_THEMES[activeTool.id];

  // Live telemetry angle readout
  const pitchDeg = ((displayProgress % 1) * -36 + (displayProgress * -18) % 360).toFixed(1);
  const yawDeg = ((displayProgress * 32) % 360).toFixed(1);

  const sideRadius = isWide ? 390 : 185;
  const vertRadius = isWide ? 320 : 250;
  const depthRadius = isWide ? 470 : 340;

  return (
    <section
      ref={sectionRef}
      id="cylinder-explorer"
      aria-label="3D Helical Rolling Cylinder Tool Explorer"
      className="relative"
      style={{ height: `${TOTAL * 78}vh`, minHeight: '6200px' }}
    >
      {/* Sticky full-viewport 3D rolling cylinder stage */}
      <div
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={endDrag}
        className={`sticky top-0 flex h-[100dvh] w-full flex-col overflow-hidden select-none focus:outline-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        style={{
          background: `radial-gradient(ellipse 75% 65% at 32% 50%, ${activeTool.accentHex}26 0%, transparent 65%), radial-gradient(ellipse 60% 60% at 78% 45%, ${activePortalTheme.secondary}1c 0%, transparent 68%)`,
        }}
      >
        {/* Subtle grid underlay */}
        <div className="sk-grid-bg sk-mask-radial pointer-events-none absolute inset-0 opacity-65" aria-hidden="true" />

        {/* Full-bleed shared Three.js background: wireframe helical cylinder + star spiral + active 3D sculpture */}
        <div className="pointer-events-none absolute inset-0 z-0 opacity-95">
          <ExploreSceneCanvas
            activeScene={activeTool.id}
            scrollProgress={displayProgress}
            ambientBackdrop
          />
        </div>

        {/* Top HUD Telemetry Bar */}
        <div className="relative z-20 mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 pt-20 sm:px-6 sm:pt-22">
          <div className="sk-glass flex items-center gap-3 rounded-2xl px-3.5 py-2">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl text-white shadow"
              style={{ backgroundColor: activeTool.accentHex }}
            >
              <Move3d className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono text-[10px] font-bold tracking-[0.18em] text-indigo-600 uppercase dark:text-cyan-300">
                3D Helical Cylinder
              </p>
              <p className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                PITCH {pitchDeg}° · YAW {yawDeg}°
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="sk-glass hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs font-bold sm:inline-flex">
              <Compass className="h-3.5 w-3.5" style={{ color: activeTool.accentHex }} />
              STATION {activeTool.number} / 10
            </span>

            <button
              type="button"
              onClick={() => scrollToStation(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Roll cylinder backward"
              className="sk-glass flex h-10 w-10 items-center justify-center rounded-xl transition hover:border-indigo-400 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToStation(activeIndex + 1)}
              disabled={activeIndex === TOTAL - 1}
              aria-label="Roll cylinder forward"
              className="sk-glass flex h-10 w-10 items-center justify-center rounded-xl transition hover:border-indigo-400 disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center 3D Dual-Axis Rolling Cylinder Stage */}
        <div className="sk-cylinder-viewport relative z-10 flex flex-1 items-center justify-center px-4">
          {/* Glowing orbital equator ring */}
          <div
            className="pointer-events-none absolute h-[430px] w-[430px] rounded-full border border-dashed opacity-25 sm:h-[580px] sm:w-[580px]"
            style={{
              borderColor: activeTool.accentHex,
              transform: `rotateX(70deg) rotateZ(${displayProgress * 22}deg)`,
            }}
            aria-hidden="true"
          />

          {/* The Cylinder Drum */}
          <div
            className="sk-cylinder-drum relative flex h-[430px] w-full max-w-[680px] items-center justify-center lg:ml-44"
          >
            {TOOLS_META.map((tool, index) => {
              const delta = index - displayProgress;
              const absDelta = Math.abs(delta);
              if (absDelta > 2.65) return null;

              const theta = delta * STEP_RAD;

              // Dual-axis helical rolling cylinder math:
              // Rotates simultaneously DOWNWARD (pitch/Y) and SIDEWAYS (yaw/X) with curved depth arc (Z)!
              const tx = Math.sin(theta * 0.95) * sideRadius;
              const ty = Math.sin(theta) * vertRadius;
              const tz = (Math.cos(theta) - 1) * depthRadius;

              const rotX = -delta * 26; // Downward barrel roll
              const rotY = delta * 30;  // Sideways cylindrical sweep
              const rotZ = -delta * 4.5; // Diagonal corkscrew bank

              const scale = clamp(1 - absDelta * 0.19, 0.56, 1.03);
              const opacity = clamp(1 - absDelta * 0.44, 0, 1);
              const blurPx = absDelta < 0.2 ? 0 : Math.min(8, (absDelta - 0.15) * 4.2);
              const isFront = absDelta < 0.45;
              const portal = PORTAL_THEMES[tool.id];

              return (
                <article
                  key={tool.id}
                  onClick={() => {
                    if (!isFront) scrollToStation(index);
                  }}
                  style={{
                    transform: `translate3d(${tx}px, ${ty}px, ${tz}px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`,
                    opacity,
                    filter: blurPx > 0 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                    zIndex: Math.round((3 - absDelta) * 20),
                    borderColor: isFront ? `${tool.accentHex}99` : undefined,
                    boxShadow: isFront
                      ? `0 28px 80px -20px ${tool.accentHex}66, 0 0 0 1px ${tool.accentHex}55`
                      : undefined,
                  }}
                  className={`sk-cylinder-face sk-glass absolute w-full max-w-[540px] rounded-[2rem] p-5 transition-colors sm:p-7 ${
                    isFront ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  {/* Top glowing rim accent */}
                  <div
                    className="pointer-events-none absolute inset-x-8 top-0 h-[2px] rounded-full"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${tool.accentHex}, ${portal.secondary}, transparent)`,
                    }}
                  />

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg"
                        style={{
                          background: `linear-gradient(135deg, ${tool.accentHex}, ${portal.secondary})`,
                          boxShadow: `0 10px 26px -6px ${tool.accentHex}88`,
                        }}
                      >
                        <ToolIcon toolId={tool.id} className="h-6 w-6" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className="font-mono text-[11px] font-extrabold tracking-widest uppercase"
                            style={{ color: tool.accentHex }}
                          >
                            {tool.number} / 10
                          </span>
                          <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase dark:bg-slate-800/80 dark:text-slate-300">
                            {tool.category}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-extrabold tracking-tight sm:text-2xl">
                          {tool.name}
                        </h3>
                      </div>
                    </div>

                    <span className="hidden rounded-xl border border-slate-300/60 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-500 dark:border-slate-700/70 dark:text-slate-400 sm:inline-block">
                      {portal.eraTo}
                    </span>
                  </div>

                  <p className="mt-3 text-sm font-bold text-slate-800 dark:text-slate-100 sm:text-base">
                    {tool.headline}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-sm">
                    {tool.description}
                  </p>

                  {/* 4 Crisp Feature Chips */}
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {tool.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 rounded-xl border border-slate-200/60 bg-white/45 px-2.5 py-2 text-[11px] font-medium leading-snug dark:border-slate-700/50 dark:bg-slate-900/50"
                      >
                        <span
                          className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-white"
                          style={{ backgroundColor: tool.accentHex }}
                        >
                          <Check className="h-2.5 w-2.5" />
                        </span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Launch CTA with Time-Travel trigger */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        launchTool(tool.id);
                      }}
                      className="group inline-flex min-h-11 items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold text-white shadow-xl transition hover:scale-[1.03]"
                      style={{
                        background: `linear-gradient(120deg, ${tool.accentHex}, ${portal.secondary})`,
                        boxShadow: `0 12px 30px -8px ${tool.accentHex}88`,
                      }}
                    >
                      <Sparkles className="h-4 w-4 transition group-hover:rotate-12" />
                      {tool.cta}
                      <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                    </button>

                    <span className="font-mono text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                      {isFront ? 'Time-Travel Portal Ready' : 'Click card to roll forward'}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Right Vertical Rotary Index Dial (Desktop) */}
        <nav
          aria-label="Cylinder Station Dial"
          className="absolute top-1/2 right-4 z-30 hidden -translate-y-1/2 flex-col items-end gap-1.5 lg:flex"
        >
          {TOOLS_META.map((tool, i) => {
            const isActive = i === activeIndex;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => scrollToStation(i)}
                aria-label={`Spin to ${tool.number} ${tool.shortName}`}
                className={`group flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all ${
                  isActive
                    ? 'scale-105 text-white shadow-lg'
                    : 'bg-white/65 text-slate-600 hover:bg-white dark:bg-slate-900/65 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
                style={isActive ? { backgroundColor: tool.accentHex } : undefined}
              >
                <span className={isActive ? 'inline' : 'hidden group-hover:inline'}>
                  {tool.shortName}
                </span>
                <span className="font-mono">{tool.number}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Progress & Drag Hint Bar */}
        <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-col items-center gap-2 px-4 pb-20 sm:pb-6">
          <div className="flex w-full max-w-md items-center gap-3">
            <span className="font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
              01
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-300/60 dark:bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${(displayProgress / (TOTAL - 1)) * 100}%`,
                  background: `linear-gradient(90deg, #6366F1, ${activeTool.accentHex}, ${activePortalTheme.secondary})`,
                }}
              />
            </div>
            <span className="font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400">
              10
            </span>
          </div>

          <p className="font-mono text-[10px] tracking-widest text-slate-500 uppercase dark:text-slate-400">
            {activeIndex === TOTAL - 1
              ? 'Cylinder complete — scroll down for quick index & footer'
              : 'Scroll, drag sideways/down, or use arrow keys to roll the cylinder'}
          </p>
        </div>
      </div>
    </section>
  );
};
