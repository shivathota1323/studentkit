import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowRight, Check, Compass, Download, Sparkles } from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { ExploreSceneCanvas } from '@/components/three/ExploreSceneCanvas';
import type { SceneKey } from '@/components/three/proceduralModels';
import { PwaInstallModal } from '@/components/common/PwaInstallModal';

export const ExplorePage: React.FC = () => {
  const { isInstalledStandalone, canNativeInstall, triggerInstallPrompt, saveExploreScroll, consumeExploreScroll } =
    useApp();
  const [activeScene, setActiveScene] = useState<SceneKey>('hero');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [installOpen, setInstallOpen] = useState(false);
  const sectionRefs = useRef<Map<SceneKey, HTMLElement>>(new Map());
  const navigate = useNavigate();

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
          className={`flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
            activeScene === 'hero'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-white/80 text-slate-500 hover:text-slate-900 dark:bg-slate-900/80 dark:text-slate-400'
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
            className={`flex items-center gap-2 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
              activeScene === tool.id
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-white/75 text-slate-500 hover:bg-white hover:text-slate-900 dark:bg-slate-900/75 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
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
              className="flex min-h-[calc(100dvh-4.5rem)] flex-col justify-center py-12"
            >
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-bold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                One digital study desk. Ten powerful tools.
              </div>

              <h1 className="font-display mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                Your Entire Student Life.{' '}
                <span className="text-indigo-600 dark:text-indigo-400">One Powerful App.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                Plan your studies, track your progress, manage your academics and achieve more with 10
                powerful student tools. Private, offline-ready, and completely free.
              </p>

              {/* Mobile compact 3D preview inside hero */}
              <div className="my-6 h-56 w-full lg:hidden">
                <ExploreSceneCanvas activeScene={activeScene} scrollProgress={scrollProgress} />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-700"
                >
                  Start Studying
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToChapter('planner')}
                  className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-slate-300 px-5 py-3 text-sm font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <Compass className="h-4 w-4" />
                  Explore All Tools
                </button>
                {!isInstalledStandalone && (
                  <button
                    type="button"
                    onClick={() => void handleInstall()}
                    className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-teal-300 bg-teal-50 px-5 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300"
                  >
                    <Download className="h-4 w-4" />
                    Install App
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => scrollToChapter('planner')}
                className="mt-10 inline-flex w-fit items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-600 dark:text-slate-400"
              >
                <ArrowDown className="h-4 w-4 animate-bounce" />
                Scroll to explore all 10 applications
              </button>
            </section>

            {/* 10 CHAPTERS */}
            <div className="relative space-y-6 border-l-2 border-indigo-500/20 pl-5 sm:pl-8">
              {TOOLS_META.map((tool) => {
                const isActive = activeScene === tool.id;
                return (
                  <section
                    key={tool.id}
                    ref={setSectionRef(tool.id)}
                    id={`chapter-${tool.id}`}
                    className="flex min-h-[85dvh] flex-col justify-center py-14"
                  >
                    <div
                      className={`sk-card p-6 transition-all duration-300 sm:p-8 ${
                        isActive
                          ? 'ring-2 ring-indigo-500/40 shadow-xl'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold tracking-wider text-white"
                          style={{ backgroundColor: tool.accentHex }}
                        >
                          {tool.number} / 10 · {tool.name}
                        </span>
                        <span className="text-xs font-semibold text-slate-400 uppercase">
                          {tool.category}
                        </span>
                      </div>

                      <h2 className="font-display mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
                        <button
                          type="button"
                          onClick={() => openTool(tool.route, tool.id)}
                          className="text-left hover:text-indigo-600 dark:hover:text-indigo-400"
                        >
                          {tool.headline}
                        </button>
                      </h2>

                      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                        {tool.description}
                      </p>

                      <ul className="mt-5 space-y-2.5">
                        {tool.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5 text-sm">
                            <span
                              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-white"
                              style={{ backgroundColor: tool.accentHex }}
                            >
                              <Check className="h-3 w-3" />
                            </span>
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openTool(tool.route, tool.id)}
                          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:opacity-95"
                          style={{ backgroundColor: tool.accentHex }}
                        >
                          {tool.cta}
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          </div>

          {/* Right column: Single sticky shared 3D viewport on desktop */}
          <div className="hidden lg:col-span-6 lg:block">
            <div className="sticky top-20 flex h-[calc(100dvh-6.5rem)] flex-col justify-center">
              <div
                className="sk-card relative h-[520px] w-full overflow-hidden p-4 shadow-2xl"
                style={{
                  background: activeTool
                    ? `radial-gradient(circle at 50% 45%, ${activeTool.accentHex}22, transparent 70%)`
                    : 'radial-gradient(circle at 50% 45%, rgba(79,70,229,0.18), transparent 70%)',
                }}
              >
                <div className="flex items-center justify-between px-2">
                  <span className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    {activeTool ? `${activeTool.number} / 10 — ${activeTool.shortName}` : 'StudentKit Interactive Desk'}
                  </span>
                  {activeTool && (
                    <button
                      type="button"
                      onClick={() => openTool(activeTool.route, activeTool.id)}
                      className="rounded-lg bg-indigo-600/10 px-3 py-1 text-xs font-bold text-indigo-600 hover:bg-indigo-600/20 dark:text-indigo-300"
                    >
                      Open App →
                    </button>
                  )}
                </div>

                <div className="h-[430px] w-full">
                  <ExploreSceneCanvas activeScene={activeScene} scrollProgress={scrollProgress} />
                </div>

                {/* Accessible HTML overlay trigger for keyboard & click access to active 3D scene */}
                {activeTool && (
                  <div className="flex items-center justify-between border-t border-slate-200/70 px-2 pt-2.5 text-xs dark:border-slate-800/70">
                    <span className="text-slate-500 dark:text-slate-400">
                      Drag or move pointer to inspect • Click button to launch
                    </span>
                    <button
                      type="button"
                      onClick={() => openTool(activeTool.route, activeTool.id)}
                      className="font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      {activeTool.cta}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <PwaInstallModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
};
