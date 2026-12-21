import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Calendar, CheckSquare, FileText, Search, Settings, X } from 'lucide-react';
import { TOOLS_META } from '@/constants/tools';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import { useTimeTravel } from '@/context/TimeTravelContext';
import type { Exam, FlashcardDeck, SavedResume, StudyTask, Subject, ToolId } from '@/types';

interface SearchResultItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  route: string;
  toolId?: ToolId;
}

export const CommandPalette: React.FC = () => {
  const { commandPaletteOpen, setCommandPaletteOpen, setQuickAddOpen } = useApp();
  const { launchTool } = useTimeTravel();
  const [query, setQuery] = useState('');
  const [records, setRecords] = useState<{
    subjects: Subject[];
    tasks: StudyTask[];
    exams: Exam[];
    decks: FlashcardDeck[];
    resumes: SavedResume[];
  }>({ subjects: [], tasks: [], exams: [], decks: [], resumes: [] });
  const navigate = useNavigate();

  useEffect(() => {
    if (!commandPaletteOpen) return;
    setQuery('');
    Promise.all([
      db.subjects.toArray(),
      db.tasks.toArray(),
      db.exams.toArray(),
      db.decks.toArray(),
      db.resumes.toArray(),
    ]).then(([subjects, tasks, exams, decks, resumes]) => {
      setRecords({ subjects, tasks, exams, decks, resumes });
    });
  }, [commandPaletteOpen]);

  const items = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const all: SearchResultItem[] = [
      ...TOOLS_META.map((t) => ({
        id: `tool-${t.id}`,
        group: 'Tools',
        title: `${t.number} · ${t.name}`,
        subtitle: t.description,
        route: t.route,
        toolId: t.id,
      })),
      { id: 'nav-dashboard', group: 'Navigation', title: 'Productivity Dashboard', route: '/dashboard' },
      { id: 'nav-explore', group: 'Navigation', title: 'Explore 3D Showcase', route: '/' },
      { id: 'nav-settings', group: 'Navigation', title: 'Settings, Backup & Privacy', route: '/settings' },
      ...records.subjects.map((s) => ({
        id: `sub-${s.id}`,
        group: 'Subjects',
        title: s.name,
        subtitle: s.code || 'Subject',
        route: '/tools/planner',
      })),
      ...records.tasks.map((t) => ({
        id: `task-${t.id}`,
        group: 'Study Tasks',
        title: t.title,
        subtitle: `Due ${t.dueDate} • ${t.priority}`,
        route: '/tools/planner',
      })),
      ...records.exams.map((e) => ({
        id: `exam-${e.id}`,
        group: 'Exams',
        title: e.name,
        subtitle: new Date(e.examDateTime).toLocaleDateString(),
        route: '/tools/exams',
      })),
      ...records.decks.map((d) => ({
        id: `deck-${d.id}`,
        group: 'Flashcard Decks',
        title: d.title,
        subtitle: d.description,
        route: '/tools/flashcards',
      })),
      ...records.resumes.map((r) => ({
        id: `res-${r.id}`,
        group: 'Resumes',
        title: r.name,
        subtitle: r.personal.headline,
        route: '/tools/resume',
      })),
    ];

    if (!q) return all.slice(0, 14);
    return all
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(q)) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 18);
  }, [query, records]);

  if (!commandPaletteOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-16 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Global search and command palette"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="sk-card w-full max-w-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-5 w-5 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools, tasks, exams, subjects, decks, resumes..."
            className="w-full bg-transparent text-sm outline-none"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Close search"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          <button
            type="button"
            onClick={() => {
              setCommandPaletteOpen(false);
              setQuickAddOpen(true);
            }}
            className="mb-1 flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
          >
            <span>+ Quick Add (Task, Exam, Attendance, Expense, Flashcard)</span>
            <ArrowRight className="h-4 w-4" />
          </button>

          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">No matches found for &ldquo;{query}&rdquo;.</p>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCommandPaletteOpen(false);
                  if (item.toolId) launchTool(item.toolId);
                  else navigate(item.route);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="shrink-0 text-slate-400">
                    {item.group === 'Study Tasks' && <CheckSquare className="h-4 w-4" />}
                    {item.group === 'Exams' && <Calendar className="h-4 w-4" />}
                    {item.group === 'Flashcard Decks' && <BookOpen className="h-4 w-4" />}
                    {item.group === 'Resumes' && <FileText className="h-4 w-4" />}
                    {(item.group === 'Tools' || item.group === 'Navigation' || item.group === 'Subjects') && (
                      <Settings className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.title}</p>
                    {item.subtitle && (
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                    )}
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {item.group}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
