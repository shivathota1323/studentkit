import React, { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { AlertTriangle, Download, Plus, Target, Trash2, Wallet } from 'lucide-react';
import { db } from '@/db/database';
import { useApp } from '@/context/AppContext';
import type { CategoryBudget, SavingsGoal, Transaction } from '@/types';
import {
  exportTransactionsToCSV,
  formatMoney,
  fromMinorUnits,
  summarizeExpenses,
  toMinorUnits,
} from '@/utils/finance';
import { downloadTextFile } from '@/utils/backup';
import { SUPPORTED_CURRENCIES } from '@/constants/tools';
import { ToolMini3D } from '@/components/three/ToolMini3D';
import { AccessibleBarChart, EmptyState } from '@/components/common/CommonUI';

export const ExpenseTrackerPage: React.FC = () => {
  const { preferences, updatePrefs, recordToolVisit, pushToast } = useApp();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [catBudgets, setCatBudgets] = useState<CategoryBudget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);

  // Transaction form
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(preferences.customExpenseCategories[0] || 'Food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [recurring, setRecurring] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('All');
  const [filterMonth, setFilterMonth] = useState(() => format(new Date(), 'yyyy-MM'));

  // Custom category & Savings goal forms
  const [newCat, setNewCat] = useState('');
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const loadAll = async () => {
    const [tx, cb, sg] = await Promise.all([
      db.transactions.toArray(),
      db.categoryBudgets.toArray(),
      db.savingsGoals.toArray(),
    ]);
    setTransactions(tx.sort((a, b) => b.date.localeCompare(a.date)));
    setCatBudgets(cb);
    setGoals(sg);
  };

  useEffect(() => {
    void recordToolVisit('expenses', 'Tracking Expenses');
    void loadAll();
  }, [recordToolVisit]);

  const summary = useMemo(
    () =>
      summarizeExpenses(
        transactions,
        preferences.currency,
        preferences.monthlyBudgetMinor,
        catBudgets,
        filterMonth,
      ),
    [transactions, preferences.currency, preferences.monthlyBudgetMinor, catBudgets, filterMonth],
  );

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((t) => {
      if (t.currency !== preferences.currency) return false;
      if (filterMonth && !t.date.startsWith(filterMonth)) return false;
      if (filterCat !== 'All' && t.category !== filterCat) return false;
      if (q && !t.note.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [transactions, preferences.currency, filterMonth, filterCat, search]);

  const addTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;
    await db.transactions.put({
      id: crypto.randomUUID(),
      type: txType,
      amountMinor: toMinorUnits(num, preferences.currency),
      currency: preferences.currency,
      category: txType === 'income' ? 'Income' : category,
      note: note.trim() || category,
      date,
      recurring,
      recurrenceInterval: recurring ? 'monthly' : undefined,
      createdAt: new Date().toISOString(),
    });
    setAmount('');
    setNote('');
    await loadAll();
    pushToast({ title: `${txType === 'income' ? 'Income' : 'Expense'} added`, variant: 'success' });
  };

  const deleteTransaction = async (tx: Transaction) => {
    await db.transactions.delete(tx.id);
    await loadAll();
    pushToast({
      title: 'Transaction deleted',
      variant: 'info',
      undoAction: async () => {
        await db.transactions.put(tx);
        await loadAll();
      },
    });
  };

  const addCustomCategory = async () => {
    const cleaned = newCat.trim();
    if (!cleaned || preferences.customExpenseCategories.includes(cleaned)) return;
    await updatePrefs({
      customExpenseCategories: [...preferences.customExpenseCategories, cleaned],
    });
    setCategory(cleaned);
    setNewCat('');
  };

  const addSavingsGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const tgt = Number(goalTarget);
    if (!goalName.trim() || !Number.isFinite(tgt) || tgt <= 0) return;
    await db.savingsGoals.put({
      id: crypto.randomUUID(),
      name: goalName.trim(),
      targetMinor: toMinorUnits(tgt, preferences.currency),
      savedMinor: 0,
      currency: preferences.currency,
    });
    setGoalName('');
    setGoalTarget('');
    await loadAll();
  };

  const categoryChart = Object.entries(summary.byCategoryMinor)
    .map(([cat, minor]) => ({
      label: cat.slice(0, 7),
      value: Number(fromMinorUnits(minor, preferences.currency).toFixed(2)),
      color: '#059669',
    }))
    .slice(0, 7);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">Student Expense Tracker</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Monthly & category budgets, savings goals, analytics, and multi-currency integer-precision math.
          </p>
        </div>
        <ToolMini3D
          toolId="expenses"
          metricLabel="Monthly Budget Left"
          metricValue={formatMoney(summary.remainingBudgetMinor, preferences.currency)}
          progressPercent={Math.min(100, summary.budgetUsedPercent)}
        />
      </div>

      {/* Budget & Currency Bar */}
      <section className="sk-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="font-semibold">
            Currency:
            <select
              value={preferences.currency}
              onChange={(e) => void updatePrefs({ currency: e.target.value })}
              className="ml-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-900"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-semibold">
            Monthly Budget:
            <input
              type="number"
              min={0}
              value={fromMinorUnits(preferences.monthlyBudgetMinor, preferences.currency)}
              onChange={(e) =>
                void updatePrefs({
                  monthlyBudgetMinor: toMinorUnits(Number(e.target.value) || 0, preferences.currency),
                })
              }
              className="ml-2 w-28 rounded-lg border border-slate-300 bg-transparent px-2.5 py-1.5 font-bold dark:border-slate-700"
            />
          </label>
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="rounded-lg border border-slate-300 bg-transparent px-2.5 py-1.5 dark:border-slate-700"
          />
        </div>

        <button
          type="button"
          onClick={() =>
            downloadTextFile(
              `studentkit-expenses-${filterMonth}.csv`,
              exportTransactionsToCSV(filteredTransactions),
              'text/csv',
            )
          }
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-300 px-3 font-semibold dark:border-slate-700"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </section>

      {summary.budgetUsedPercent >= 85 && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          You have used {summary.budgetUsedPercent}% of your monthly budget for {filterMonth}.
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sk-card p-4">
          <p className="text-xs text-slate-500">Income ({filterMonth})</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-600">
            {formatMoney(summary.totalIncomeMinor, preferences.currency)}
          </p>
        </div>
        <div className="sk-card p-4">
          <p className="text-xs text-slate-500">Expenses ({filterMonth})</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-600">
            {formatMoney(summary.totalExpenseMinor, preferences.currency)}
          </p>
        </div>
        <div className="sk-card p-4">
          <p className="text-xs text-slate-500">Net Balance</p>
          <p className="mt-1 text-2xl font-extrabold">
            {formatMoney(summary.netBalanceMinor, preferences.currency)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Add Transaction + Savings Goals */}
        <section className="space-y-4 lg:col-span-5">
          <form onSubmit={addTransaction} className="sk-card space-y-3 p-5">
            <h2 className="text-base font-bold">Record Transaction</h2>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
              {(['expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTxType(t)}
                  className={`min-h-9 rounded-lg text-xs font-bold capitalize ${
                    txType === t ? 'bg-white text-emerald-600 shadow-xs dark:bg-slate-800' : 'text-slate-500'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Amount (${preferences.currency})`}
                className="min-h-11 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
              />
            </div>
            {txType === 'expense' && (
              <div className="flex gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  {preferences.customExpenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  placeholder="+ Custom"
                  className="min-h-11 w-28 rounded-xl border border-slate-300 bg-transparent px-2.5 text-xs dark:border-slate-700"
                />
                <button
                  type="button"
                  onClick={() => void addCustomCategory()}
                  className="min-h-11 rounded-xl border border-slate-300 px-3 text-xs font-bold dark:border-slate-700"
                >
                  Add
                </button>
              </div>
            )}
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Description (e.g., Campus canteen)"
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-transparent px-3 text-sm dark:border-slate-700"
            />
            <label className="flex items-center gap-2 text-xs font-medium">
              <input type="checkbox" checked={recurring} onChange={(e) => setRecurring(e.target.checked)} />
              Recurring monthly item
            </label>
            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" /> Add {txType === 'income' ? 'Income' : 'Expense'}
            </button>
          </form>

          {/* Savings Goals */}
          <div className="sk-card space-y-3 p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <Target className="h-4 w-4 text-emerald-500" /> Savings Goals
            </h2>
            <form onSubmit={addSavingsGoal} className="flex gap-2">
              <input
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                placeholder="Goal (e.g., Laptop)"
                className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
              />
              <input
                type="number"
                min="1"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder="Target"
                className="min-h-10 w-24 rounded-xl border border-slate-300 bg-transparent px-2 text-xs dark:border-slate-700"
              />
              <button type="submit" className="min-h-10 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white">
                Add
              </button>
            </form>
            {goals
              .filter((g) => g.currency === preferences.currency)
              .map((g) => {
                const pct = Math.min(100, Math.round((g.savedMinor / Math.max(1, g.targetMinor)) * 100));
                return (
                  <div key={g.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div className="flex justify-between font-bold">
                      <span>{g.name}</span>
                      <span>
                        {formatMoney(g.savedMinor, g.currency)} / {formatMoney(g.targetMinor, g.currency)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await db.savingsGoals.put({
                            ...g,
                            savedMinor: g.savedMinor + toMinorUnits(100, g.currency),
                          });
                          await loadAll();
                        }}
                        className="rounded-lg bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                      >
                        +100
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await db.savingsGoals.delete(g.id);
                          await loadAll();
                        }}
                        className="text-slate-400 hover:text-red-500"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>

        {/* Chart & History */}
        <section className="space-y-4 lg:col-span-7">
          {categoryChart.length > 0 && (
            <div className="sk-card p-5">
              <h2 className="text-sm font-bold">Spending by Category ({filterMonth})</h2>
              <div className="mt-3">
                <AccessibleBarChart data={categoryChart} height={130} />
              </div>
            </div>
          )}

          <div className="sk-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Transactions</h2>
              <div className="flex gap-2">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search..."
                  className="min-h-9 rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
                />
                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="min-h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="All">All Categories</option>
                  {preferences.customExpenseCategories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTransactions.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<Wallet className="h-7 w-7" />}
                  title="No transactions recorded"
                  description="Add an expense or income entry to see category analytics and budget tracking."
                />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTransactions.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{tx.note}</p>
                      <p className="text-xs text-slate-500">
                        {tx.date} · {tx.category}
                        {tx.recurring ? ' · Recurring' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-extrabold ${
                          tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '−'}
                        {formatMoney(tx.amountMinor, tx.currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void deleteTransaction(tx)}
                        aria-label="Delete transaction"
                        className="text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
