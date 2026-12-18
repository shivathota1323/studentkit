import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LayoutGrid, Search, Star } from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { ToolIcon } from '@/components/layout/AppShell';
import { createTiltHandlers } from '@/utils/tilt';
import type { ToolId } from '@/types';

const CATEGORIES = ['All', 'Study', 'Academics', 'Utilities'] as const;

export const ToolsIndexPage: React.FC = () => {
  const { preferences, updatePrefs } = useApp();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('All');
  const tilt = createTiltHandlers(6);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TOOLS_META.filter((t) => {
      if (category !== 'All' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.features.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const toggleFavorite = (id: ToolId) => {
    const exists = preferences.favoriteTools.includes(id);
    const next = exists
      ? preferences.favoriteTools.filter((t) => t !== id)
      : [...preferences.favoriteTools, id];
    void updatePrefs({ favoriteTools: next });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="sk-card relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-52 w-64 rounded-full bg-gradient-to-br from-indigo-500/25 via-violet-500/20 to-cyan-500/25 blur-3xl"
        />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="sk-eyebrow">
              <LayoutGrid className="h-3.5 w-3.5" />
              The full toolkit
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-extrabold sm:text-3xl">
                All 10 <span className="sk-grad-text">StudentKit</span> Tools
              </h1>
              <span
                className="fn-badge fn-badge--sun fn-badge--slight"
                style={{ animationDelay: '0.4s' }}
              >
                All free
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Every tool saves locally in IndexedDB and works offline.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute top-3.5 left-3.5 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tools..."
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white/80 pr-3.5 pl-10 text-sm backdrop-blur-md transition-colors focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900/70"
            />
          </div>
        </div>
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-10 rounded-full px-5 text-xs font-bold transition-all duration-300 ${
              category === cat
                ? 'sk-btn-primary text-white'
                : 'sk-btn-ghost rounded-full'
            }`}
          >
            {cat}
            {cat !== 'All' && (
              <span className="ml-1.5 opacity-70">
                {TOOLS_META.filter((t) => t.category === cat).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tool grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tool, i) => {
          const isFav = preferences.favoriteTools.includes(tool.id);
          return (
            <div
              key={tool.id}
              data-s3d=""
              className={`sk-card sk-tilt fn-brut group relative flex flex-col justify-between overflow-hidden p-5 sk-fade-up ${
                i < 6 ? `sk-d${i + 1}` : ''
              }`}
              style={{ ['--accent' as string]: tool.accentHex }}
              onMouseMove={tilt.onMouseMove}
              onMouseLeave={tilt.onMouseLeave}
            >
              {/* Accent ribbon */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-1"
                style={{
                  backgroundImage: `linear-gradient(90deg, ${tool.accentHex}, ${tool.accentHex}66, transparent)`,
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 -right-16 h-44 w-44 rounded-full opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100"
                style={{ background: `radial-gradient(circle, ${tool.accentHex}45, transparent 70%)` }}
              />

              <div className="relative">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="sk-icon-tile h-12 w-12 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-105"
                      style={{ backgroundColor: tool.accentHex, ['--accent' as string]: tool.accentHex }}
                    >
                      <ToolIcon toolId={tool.id} className="h-5.5 w-5.5" />
                    </span>
                    <div>
                      <span className="text-[11px] font-bold text-slate-400">
                        {tool.number} · {tool.category}
                      </span>
                      <h2 className="text-base font-bold">{tool.name}</h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(tool.id)}
                    aria-label={isFav ? `Unpin ${tool.name} from favorites` : `Pin ${tool.name} to favorites`}
                    className={`flex min-h-10 min-w-10 items-center justify-center rounded-xl transition ${
                      isFav
                        ? 'text-amber-500 drop-shadow-[0_0_8px_rgba(245,158,11,0.6)] hover:bg-amber-50 dark:hover:bg-amber-950/40'
                        : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{tool.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {tool.features.slice(0, 2).map((f) => (
                    <span key={f} className="sk-chip px-2.5 py-0.5 text-[10px]">
                      {f.length > 34 ? `${f.slice(0, 33)}…` : f}
                    </span>
                  ))}
                </div>
              </div>

              <Link
                to={tool.route}
                className="fn-cta relative mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white transition-all duration-300"
                style={{ backgroundColor: tool.accentHex }}
              >
                {tool.cta}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="sk-card col-span-full flex flex-col items-center gap-2 p-10 text-center">
            <Search className="h-8 w-8 text-slate-400" />
            <p className="text-sm font-bold">No tools match your filter</p>
            <p className="text-xs text-slate-500">Try a different keyword or category.</p>
          </div>
        )}
      </div>
    </div>
  );
};
