import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CheckSquare,
  GraduationCap,
  Play,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import { toMinorUnits } from '@/utils/finance';
import { DEFAULT_EXPENSE_CATEGORIES } from '@/constants/tools';

type QuickTab = 'task' | 'exam' | 'expense' | 'flashcard';

export const QuickAddModal: React.FC = () => {
  const { quickAddOpen, setQuickAddOpen, preferences, pushToast, startTimer } = useApp();
  const [tab, setTab] = useState<QuickTab>('task');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [backText, setBackText] = useState('');
  const navigate = useNavigate();

  if (!quickAddOpen) return null;

  const close = () => {
    setQuickAddOpen(false);
    setTitle('');
    setAmount('');
    setBackText('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();

    if (tab === 'task') {
      await db.tasks.put({
        id: crypto.randomUUID(),
        title: title.trim(),
        priority: 'medium',
        dueDate: date,
        scheduledDate: date,
        estimatedMinutes: 45,
        completed: false,
        recurrence: 'none',
        subtasks: [],
        createdAt: now,
        updatedAt: now,
      });
      pushToast({ title: 'Study task added', variant: 'success' });
    } else if (tab === 'exam') {
      await db.exams.put({
        id: crypto.randomUUID(),
        name: title.trim(),
        examDateTime: `${date}T09:00:00`,
        importance: 'high',
        dailyStudyGoalMinutes: 60,
        topics: [],
        createdAt: now,
        updatedAt: now,
      });
      pushToast({ title: 'Exam added to countdown', variant: 'success' });
    } else if (tab === 'expense') {
      const num = Number(amount);
      if (!Number.isFinite(num) || num <= 0) return;
      await db.transactions.put({
        id: crypto.randomUUID(),
        type: 'expense',
        amountMinor: toMinorUnits(num, preferences.currency),
        currency: preferences.currency,
        category,
        note: title.trim(),
        date,
        recurring: false,
        createdAt: now,
      });
      pushToast({ title: 'Expense recorded', variant: 'success' });
    } else if (tab === 'flashcard') {
      let deck = (await db.decks.toArray())[0];
      if (!deck) {
        deck = {
          id: crypto.randomUUID(),
          title: 'Quick Study Deck',
          createdAt: now,
          updatedAt: now,
        };
        await db.decks.put(deck);
      }
      await db.flashcards.put({
        id: crypto.randomUUID(),
        deckId: deck.id,
        front: title.trim(),
        back: backText.trim() || 'Add details in Quiz & Flashcards',
        type: 'flashcard',
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        nextReviewDate: date,
        difficultyScore: 2,
      });
      pushToast({ title: `Flashcard added to "${deck.title}"`, variant: 'success' });
    }
    close();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Add"
      onClick={close}
    >
      <div className="sk-card w-full max-w-lg p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Quick Actions</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Close Quick Add"
            className="flex min-h-10 min-w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              startTimer({ mode: 'focus' });
              close();
              navigate('/tools/focus');
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Play className="h-3.5 w-3.5" /> Start Focus
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              navigate('/tools/attendance');
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <UserCheck className="h-3.5 w-3.5" /> Mark Attendance
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              navigate('/tools/cgpa');
            }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <GraduationCap className="h-3.5 w-3.5" /> Calculate GPA
          </button>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
          {(
            [
              ['task', 'Task', CheckSquare],
              ['exam', 'Exam', Calendar],
              ['expense', 'Expense', Wallet],
              ['flashcard', 'Card', BookOpen],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex min-h-10 items-center justify-center gap-1 rounded-lg text-xs font-semibold transition ${
                tab === id
                  ? 'bg-white text-indigo-600 shadow-xs dark:bg-slate-800 dark:text-indigo-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {tab === 'task'
                ? 'Task Title'
                : tab === 'exam'
                  ? 'Exam Name'
                  : tab === 'expense'
                    ? 'Expense Note'
                    : 'Question / Term'}
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                tab === 'task'
                  ? 'e.g., Complete Calculus problem set'
                  : tab === 'exam'
                    ? 'e.g., Data Structures Midterm'
                    : tab === 'expense'
                      ? 'e.g., Textbooks & lunch'
                      : 'e.g., What is Big-O of binary search?'
              }
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
            />
          </div>

          {tab === 'expense' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">
                  Amount ({preferences.currency})
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {preferences.customExpenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {tab === 'flashcard' ? (
            <div>
              <label className="mb-1 block text-xs font-semibold">Answer / Definition</label>
              <textarea
                rows={2}
                value={backText}
                onChange={(e) => setBackText(e.target.value)}
                placeholder="O(log n)"
                className="w-full rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-700"
              />
            </div>
          ) : (
            <div>
              <label className="mb-1 block text-xs font-semibold">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3.5 text-sm dark:border-slate-700"
              />
            </div>
          )}

          <button
            type="submit"
            className="min-h-11 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Save to StudentKit
          </button>
        </form>
      </div>
    </div>
  );
};
