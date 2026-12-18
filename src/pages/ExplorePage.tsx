import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Check,
  Compass,
  Download,
  Github,
  Lock,
  Sparkles,
  Zap,
} from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { ExploreSceneCanvas } from '@/components/three/ExploreSceneCanvas';
import { BrandLogo } from '@/components/common/BrandLogo';
import { createTiltHandlers } from '@/utils/tilt';
import { useFnReveal } from '@/utils/reveal';
import type { SceneKey } from '@/components/three/proceduralModels';
import { PwaInstallModal } from '@/components/common/PwaInstallModal';

const HERO_STATS = [
  { icon: Zap, value: '10', label: 'Integrated tools' },
  { icon: Lock, value: '100%', label: 'Offline & private' },
  { icon: BadgeCheck, value: '₹0', label: 'Free forever' },
  { icon: Sparkles, value: '0', label: 'Ads & tracking' },
] as const;

const TICKER_TEXT = TOOLS_META.map((t) => t.shortName.toUpperCase()).join('  ✦  ');

export const ExplorePage: React.FC = () => {
  const { isInstalledStandalone, canNativeInstall, triggerInstallPrompt, saveExploreScroll, consumeExploreScroll } =
    useApp();
  const [activeScene, setActiveScene] = useState<SceneKey>('hero');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [installOpen, setInstallOpen] = useState(false);
  const sectionRefs = useRef<Map<SceneKey, HTMLElement>>(new Map());
  const navigate = useNavigate();
  const cardTilt = createTiltHandlers(6);
  const panelTilt = createTiltHandlers(3.5);
  useFnReveal();

  // Restore scroll position when returning from an internal tool
  useEffect(() => {
    const saved = consumeExploreScroll();
    if (saved) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: saved.y, behavior: 'auto' });
        if (saved.chapterId) setActiveScene(saved.chapterId);
      });
    }
  }, [consumeExploreScroll]);

  // Track active chapter cleanly without hijacking native scroll
  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY < 120) {
        setActiveScene('hero');
        setScrollProgress(0);
        return;
      }
      const viewportMid = window.scrollY + window.innerHeight * 0.45;
      let currentKey: SceneKey = 'hero';
      let progress = 0;

      sectionRefs.current.forEach((el, key) => {
        const top = el.offsetTop;
        const height = Math.max(1, el.offsetHeight);
        if (viewportMid >= top && viewportMid <= top + height) {
          currentKey = key;
          progress = Math.min(1, Math.max(0, (viewportMid - top) / height));
        }
      });

      setActiveScene(currentKey);
      setScrollProgress(progress);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const setSectionRef = (key: SceneKey) => (el: HTMLElement | null) => {
    if (el) sectionRefs.current.set(key, el);
    else sectionRefs.current.delete(key);
  };

  const scrollToChapter = (key: SceneKey) => {
    const el = sectionRefs.current.get(key);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openTool = (route: string, toolId: SceneKey) => {
    saveExploreScroll(window.scrollY, toolId === 'hero' ? undefined : toolId);
    navigate(route);
  };

  const handleInstall = async () => {
    if (canNativeInstall) {
      await triggerInstallPrompt();
    } else {
      setInstallOpen(true);
    }
  };

  const activeTool = activeScene === 'hero' ? null : TOOLS_META.find((t) => t.id === activeScene);

  return (
    <div className="relative">
      {/* Subtle chapter quick-jump rail on desktop */}
      <nav
        aria-label="3D Chapter Navigation"
        className="fixed top-1/2 right-4 z-30 hidden -translate-y-1/2 flex-col items-end gap-2 lg:flex"
      >
        <button
          type="button"
          onClick={() => scrollToChapter('hero')}
          aria-label="Jump to Hero"
          className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold backdrop-blur-md transition-all duration-300 ${
            activeScene === 'hero'
              ? 'sk-btn-primary min-w-16 justify-center text-white shadow-lg'
              : 'sk-glass text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300'
          }`}
        >
          <span>Top</span>
        </button>
        {TOOLS_META.map((tool) => (
          <button
            key={tool.id}
            type="button"
            onClick={() => scrollToChapter(tool.id)}
            aria-label={`Jump to ${tool.number} ${tool.shortName}`}
            title={tool.shortName}
            className={`flex items-center justify-center rounded-full px-3 py-1.5 text-[11px] font-bold backdrop-blur-md transition-all duration-300 ${
              activeScene === tool.id
                ? 'sk-btn-primary min-w-11 text-white shadow-lg'
                : 'sk-glass text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300'
            }`}
            style={
              activeScene === tool.id && !activeScene.startsWith('hero')
                ? { backgroundImage: `linear-gradient(135deg, ${tool.accentHex}, ${tool.accentHex}bb)` }
                : undefined
            }
          >
            <span>{tool.number}</span>
          </button>
        ))}
      </nav>

      {/* Main layout: left scrolling storytelling + right sticky single shared WebGL canvas */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="lg:grid lg:grid-cols-12 lg:gap-10">
          {/* Left column: Hero + 10 chapters */}
          <div className="lg:col-span-6">
            {/* HERO */}
            <section
              ref={setSectionRef('hero')}
              data-s3d-hero=""
              className="relative flex min-h-[calc(100dvh-4.5rem)] flex-col justify-center py-12"
            >
              {/* Funk blobs + dot grid behind the hero */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <span
                  className="fn-blob fn-blob--lime"
                  style={{ width: 320, height: 320, top: -80, left: -100 }}
                />
                <span
                  className="fn-blob fn-blob--violet"
                  style={{ width: 260, height: 260, top: '38%', left: '34%' }}
                />
                <span
                  className="fn-blob fn-blob--coral"
                  style={{ width: 240, height: 240, bottom: -60, left: -40 }}
                />
                <span
                  className="fn-blob fn-blob--cyan"
                  style={{ width: 220, height: 220, top: '12%', right: -70 }}
                />
                <span className="fn-dots" />
              </div>

              {/* Floating3D doodles */}
              <span
                aria-hidden="true"
                className="sk-doodle-wiggle pointer-events-none absolute top-16 right-6 hidden text-indigo-400/80 xl:block dark:text-indigo-300/80"
              >
                <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z" />
                </svg>
              </span>
              <span
                aria-hidden="true"
                className="sk-doodle-spin pointer-events-none absolute bottom-32 left-0 hidden h-9 w-9 rounded-full border-2 border-dashed border-cyan-400/70 xl:block"
              />
              <span
                aria-hidden="true"
                className="sk-doodle-wiggle pointer-events-none absolute top-1/2 -left-8 hidden text-violet-400/70 xl:block dark:text-violet-300/70"
                style={{ animationDelay: '1.2s' }}
              >
                <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0L14.6 9.4L24 12L14.6 14.6L12 24L9.4 14.6L0 12L9.4 9.4L12 0Z" />
                </svg>
              </span>

              {/* Rotating orbit sticker */}
              <div
                aria-hidden="true"
                className="sk-sticker absolute top-6 right-2 hidden h-24 w-24 text-indigo-500/90 lg:block xl:right-8 dark:text-indigo-300/90"
              >
                <svg viewBox="0 0 100 100" className="sk-orbit h-full w-full">
                  <defs>
                    <path
                      id="sk-orbit-path"
                      d="M50,50 m-39,0 a39,39 0 1,1 78,0 a39,39 0 1,1 -78,0"
                      fill="none"
                    />
                  </defs>
                  <text
                    fontSize="8.8"
                    fontWeight="800"
                    letterSpacing="1.7"
                    fill="currentColor"
                    fontFamily="'Plus Jakarta Sans', sans-serif"
                  >
                    <textPath href="#sk-orbit-path">
                      10 TOOLS ✦ OFFLINE ✦ FREE ✦
                    </textPath>
                  </text>
                  <circle cx="50" cy="50" r="7" fill="currentColor" opacity="0.9" />
                </svg>
              </div>

              <div className="sk-fade-up flex flex-wrap items-center gap-2.5">
                <div className="sk-glass inline-flex w-fit items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  <span className="sk-pulse-dot h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.9)]" />
                  <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                  One digital study desk. Ten powerful tools.
                </div>
                <span className="fn-badge fn-badge--sun hidden sm:inline-flex" style={{ animationDelay: '0.9s' }}>
                  100% Free
                </span>
                <span
                  className="fn-badge fn-badge--cyan fn-badge--r hidden md:inline-flex"
                  style={{ animationDelay: '1.15s' }}
                >
                  No ads
                </span>
              </div>

              <h1 className="font-display sk-fade-up sk-d1 fn-drop3d mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
                Your Entire Student Life.{' '}
                <span className="sk-grad-text-flow">One Powerful App.</span>
              </h1>

              <p className="sk-fade-up sk-d2 mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                Plan your studies, track your progress, manage your academics and achieve more with 10
                powerful student tools. Private, offline-ready, and completely free.
              </p>

              {/* Stats strip */}
              <div className="sk-fade-up sk-d3 mt-7 grid max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4">
                {HERO_STATS.map(({ icon: Icon, value, label }) => (
                  <div
                    key={label}
                    className="sk-glass fn-chip3d flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5"
                  >
                    <span
                      className="sk-icon-tile h-8 w-8 shrink-0"
                      style={{ ['--accent' as string]: '#6366f1' }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm leading-tight font-extrabold">{value}</p>
                      <p className="text-[10px] leading-tight font-semibold break-words text-slate-500 dark:text-slate-400">
                        {label}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Mobile compact 3D preview inside hero */}
              <div className="my-6 h-56 w-full lg:hidden">
                <ExploreSceneCanvas activeScene={activeScene} scrollProgress={scrollProgress} />
              </div>

              <div className="sk-fade-up sk-d4 mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="sk-btn-primary min-h-12 px-7 py-3 text-sm"
                >
                  Start Studying
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToChapter('planner')}
                  className="sk-btn-ghost min-h-12 rounded-2xl px-5 py-3 text-sm"
                >
                  <Compass className="h-4 w-4" />
                  Explore All Tools
                </button>
                {!isInstalledStandalone && (
                  <button
                    type="button"
                    onClick={() => void handleInstall()}
                    className="sk-btn-ghost min-h-12 rounded-2xl px-5 py-3 text-sm text-teal-700 dark:text-teal-300"
                  >
                    <Download className="h-4 w-4" />
                    Install App
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => scrollToChapter('planner')}
                className="sk-fade-up sk-d5 mt-10 inline-flex w-fit items-center gap-2 text-xs font-semibold text-slate-500 transition-colors hover:text-indigo-600 dark:text-slate-400"
              >
                <ArrowDown className="h-4 w-4 animate-bounce" />
                Scroll to explore all 10 applications
              </button>
            </section>

            {/* Funky skewed ticker band */}
            <div
              className="fn-band-wrap sk-marquee-wrap relative overflow-hidden select-none"
              aria-hidden="true"
            >
              <div className="fn-band overflow-hidden py-3">
                <div className="fn-band-text sk-marquee px-4 text-[12.5px] font-black tracking-[0.24em] uppercase">
                  <span className="flex shrink-0 pr-10">{TICKER_TEXT}  ✦</span>
                  <span className="flex shrink-0 pr-10">{TICKER_TEXT}  ✦</span>
                </div>
              </div>
              <div className="fn-band fn-band--rev overflow-hidden py-3">
                <div className="fn-band-text sk-marquee px-4 text-[12.5px] font-black tracking-[0.24em] uppercase">
                  <span className="flex shrink-0 pr-10">{TICKER_TEXT}  ✦</span>
                  <span className="flex shrink-0 pr-10">{TICKER_TEXT}  ✦</span>
                </div>
              </div>
              <span
                className="fn-badge fn-badge--cyan fn-badge--r absolute top-1.5 right-4 z-10"
                style={{ animationDelay: '1.3s' }}
              >
                10 in 1
              </span>
            </div>

            {/* 10 CHAPTERS */}
            <div className="relative space-y-6 pl-5 sm:pl-8">
              <div
                aria-hidden="true"
                className="sk-timeline absolute top-4 bottom-4 left-0 w-0.5 rounded-full"
              />
              {TOOLS_META.map((tool) => {
                const isActive = activeScene === tool.id;
                return (
                  <section
                    key={tool.id}
                    ref={setSectionRef(tool.id)}
                    id={`chapter-${tool.id}`}
                    className="relative flex min-h-[85dvh] flex-col justify-center py-14"
                  >
                    {/* Timeline node */}
                    <span
                      aria-hidden="true"
                      className={`absolute top-1/2 -left-5 hidden h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_12px_rgba(79,70,229,0.7)] transition-all duration-300 sm:block ${
                        isActive ? 'scale-125' : 'scale-90 opacity-60'
                      }`}
                      style={{ backgroundColor: tool.accentHex, borderColor: tool.accentHex }}
                    />

                    <div className="fn-reveal">
                    <div
                      data-s3d=""
                      className={`sk-card sk-tilt fn-brut relative overflow-hidden p-6 sm:p-8 ${
                        isActive ? 'sk-accent-glow' : ''
                      }`}
                      style={{ ['--accent' as string]: tool.accentHex }}
                      onMouseMove={cardTilt.onMouseMove}
                      onMouseLeave={cardTilt.onMouseLeave}
                    >
                      {/* Accent wash in the corner */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full opacity-70 blur-3xl transition-opacity duration-500"
                        style={{
                          background: `radial-gradient(circle, ${tool.accentHex}38, transparent 70%)`,
                          opacity: isActive ? 0.9 : 0.45,
                        }}
                      />

                      {/* Giant outlined chapter number */}
                      <span aria-hidden="true" className="fn-ghost-num">
                        {tool.number}
                      </span>

                      <div className="relative flex items-center justify-between gap-2">
                        <span className="sk-number-pill" style={{ ['--accent' as string]: tool.accentHex }}>
                          {tool.number} / 10 · {tool.name}
                        </span>
                        <span className="sk-chip px-3 py-1 uppercase">{tool.category}</span>
                      </div>

                      <h2 className="font-display relative mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                        <button
                          type="button"
                          onClick={() => openTool(tool.route, tool.id)}
                          className="text-left transition-colors hover:text-indigo-600 dark:hover:text-indigo-400"
                        >
                          {tool.headline}
                        </button>
                      </h2>

                      <p className="relative mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                        {tool.description}
                      </p>

                      <ul className="relative mt-5 space-y-2.5">
                        {tool.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5 text-sm">
                            <span
                              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white shadow-[0_6px_14px_-6px_rgba(0,0,0,0.6)]"
                              style={{ backgroundColor: tool.accentHex }}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="relative mt-6 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openTool(tool.route, tool.id)}
                          className="fn-cta inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition-all duration-300"
                          style={{ backgroundColor: tool.accentHex }}
                        >
                          {tool.cta}
                          <ArrowRight className="h-4 w-4" />
                        </button>
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                          Opens instantly · saves on this device
                        </span>
                      </div>
                    </div>
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Closing CTA */}
            <section className="py-14">
              <div className="fn-reveal">
              <div
                data-s3d=""
                className="sk-card fn-brut relative overflow-hidden p-8 text-center sm:p-10"
                style={{ ['--accent' as string]: '#8b5cf6' }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[420px] -translate-x-1/2 rounded-full bg-gradient-to-r from-indigo-500/30 via-violet-500/25 to-cyan-500/30 blur-3xl"
                />
                <span
                  className="fn-badge fn-badge--coral absolute top-4 right-4 z-10"
                  style={{ animationDelay: '0.3s' }}
                >
                  No sign-up
                </span>
                <span
                  className="fn-badge fn-badge--sun fn-badge--r absolute bottom-4 left-4 z-10 hidden sm:inline-flex"
                  style={{ animationDelay: '0.5s' }}
                >
                  Export anytime
                </span>
                <BrandLogo size={54} />
                <h2 className="font-display relative mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Ready to ace your semester?{' '}
                  <span className="sk-grad-text">Start in one click.</span>
                </h2>
                <p className="relative mx-auto mt-2 max-w-md text-sm text-slate-600 dark:text-slate-300">
                  No sign-up required. Your data stays in your browser — export a backup anytime.
                </p>
                <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="sk-btn-primary min-h-12 px-7 py-3 text-sm"
                  >
                    Open Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToChapter('hero')}
                    className="sk-btn-ghost min-h-12 rounded-2xl px-5 py-3 text-sm"
                  >
                    Back to Top
                  </button>
                </div>
              </div>
              </div>
            </section>
          </div>

          {/* Right column: Single sticky shared 3D viewport on desktop */}
          <div data-s3d="" className="hidden lg:col-span-6 lg:block">
            <div className="sticky top-20 flex h-[calc(100dvh-6.5rem)] flex-col justify-center">
              <div className="relative w-full">
                <span
                  className="fn-badge fn-badge--coral absolute -top-4 right-6 z-10"
                  style={{ animationDelay: '1.1s' }}
                >
                  Live 3D
                </span>
                <div
                  className="sk-glass sk-tilt fn-brut relative overflow-hidden rounded-3xl p-4"
                  style={{ ['--accent' as string]: '#6366f1' }}
                  onMouseMove={panelTilt.onMouseMove}
                  onMouseLeave={panelTilt.onMouseLeave}
                >
                {/* Ambient wash behind the model */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 transition-background duration-500"
                  style={{
                    background: activeTool
                      ? `radial-gradient(circle at 50% 45%, ${activeTool.accentHex}2e, transparent 70%)`
                      : 'radial-gradient(circle at 50% 45%, rgba(99,102,241,0.24), transparent 70%)',
                  }}
                />

                {/* HUD header */}
                <div className="relative flex items-center justify-between px-2">
                  <span className="flex items-center gap-2 text-[11px] font-extrabold tracking-[0.18em] text-slate-500 uppercase dark:text-slate-400">
                    <span className="sk-pulse-dot h-1.5 w-1.5 rounded-full bg-indigo-500" />
                    {activeTool ? `${activeTool.number} / 10 — ${activeTool.shortName}` : 'StudentKit Interactive Desk'}
                  </span>
                  {activeTool && (
                    <button
                      type="button"
                      onClick={() => openTool(activeTool.route, activeTool.id)}
                      className="sk-btn-primary rounded-lg px-3 py-1 text-xs"
                    >
                      Open App →
                    </button>
                  )}
                </div>

                {/* Viewport with HUD corner brackets */}
                <div className="relative mt-2 h-[430px] w-full">
                  <span aria-hidden="true" className="sk-bracket top-1 left-1 border-t-2 border-l-2" />
                  <span aria-hidden="true" className="sk-bracket top-1 right-1 border-t-2 border-r-2" />
                  <span aria-hidden="true" className="sk-bracket bottom-1 left-1 border-b-2 border-l-2" />
                  <span aria-hidden="true" className="sk-bracket right-1 bottom-1 border-r-2 border-b-2" />
                  <ExploreSceneCanvas activeScene={activeScene} scrollProgress={scrollProgress} />
                </div>

                {/* Accessible HTML overlay trigger for keyboard & click access to active 3D scene */}
                <div className="relative mt-2 flex items-center justify-between border-t border-slate-200/70 px-2 pt-2.5 text-xs dark:border-slate-800/70">
                  <span className="text-slate-500 dark:text-slate-400">
                    {activeTool
                      ? 'Drag or move pointer to inspect • Click button to launch'
                      : 'Living 3D study desk · scroll to switch tools'}
                  </span>
                  {activeTool ? (
                    <button
                      type="button"
                      onClick={() => openTool(activeTool.route, activeTool.id)}
                      className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {activeTool.cta}
                    </button>
                  ) : (
                    <span className="font-bold text-indigo-600 dark:text-indigo-400">10 / 10 tools</span>
                  )}
                </div>
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-8 border-t border-slate-200/70 bg-white/50 backdrop-blur-md dark:border-slate-800/70 dark:bg-[#070a14]/60">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-7 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={30} />
            <div>
              <p className="font-display text-sm font-extrabold">StudentKit</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Study smarter. Achieve more.
              </p>
            </div>
          </div>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-semibold text-slate-500 dark:text-slate-400" aria-label="Footer">
            <button type="button" onClick={() => navigate('/dashboard')} className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Dashboard
            </button>
            <button type="button" onClick={() => navigate('/tools')} className="hover:text-indigo-600 dark:hover:text-indigo-400">
              All Tools
            </button>
            <button type="button" onClick={() => navigate('/settings')} className="hover:text-indigo-600 dark:hover:text-indigo-400">
              Settings
            </button>
            <a
              href="https://github.com/shivathota1323/studentkit"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              <Github className="h-3.5 w-3.5" />
              GitHub
            </a>
          </nav>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            © {new Date().getFullYear()} StudentKit · Built with React &amp; Three.js
          </p>
        </div>
      </footer>

      <PwaInstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
};
