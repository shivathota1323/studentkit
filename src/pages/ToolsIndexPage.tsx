import React, { useMemo, useState } from 'react';
import { ArrowRight, Search, Sparkles, Star } from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import { useTimeTravel } from '@/context/TimeTravelContext';
import { ToolIcon } from '@/components/layout/AppShell';
import type { ToolId } from '@/types';

export const ToolsIndexPage: React.FC = () => {
  const { preferences, updatePrefs } = useApp();
  const { launchTool } = useTimeTravel();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | 'Study' | 'Academics' | 'Utilities'>('All');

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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">All 10 StudentKit Tools</h1>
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
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent pr-3.5 pl-10 text-sm dark:border-slate-700"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['All', 'Study', 'Academics', 'Utilities'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`min-h-10 rounded-xl px-4 text-xs font-semibold transition ${
              category === cat
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tool) => {
          const isFav = preferences.favoriteTools.includes(tool.id);
          return (
            <div
              key={tool.id}
              className="sk-bento-card sk-glass flex flex-col justify-between rounded-3xl p-5"
              style={{ borderColor: `${tool.accentHex}38` }}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-sm"
                      style={{ backgroundColor: tool.accentHex }}
                    >
                      <ToolIcon toolId={tool.id} className="h-5 w-5" />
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
                        ? 'text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/40'
                        : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Star className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                </div>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{tool.description}</p>
              </div>

              <button
                type="button"
                onClick={() => launchTool(tool.id)}
                className="group mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:scale-[1.02]"
                style={{ backgroundColor: tool.accentHex }}
              >
                <Sparkles className="h-3.5 w-3.5 transition group-hover:rotate-12" />
                {tool.cta}
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
