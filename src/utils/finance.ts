import { SUPPORTED_CURRENCIES } from '@/constants/tools';
import type { CategoryBudget, Transaction } from '@/types';

export function getCurrencyDecimals(currencyCode: string): number {
  return SUPPORTED_CURRENCIES.find((c) => c.code === currencyCode)?.decimals ?? 2;
}

export function toMinorUnits(majorAmount: number, currencyCode: string): number {
  if (!Number.isFinite(majorAmount)) return 0;
  const decimals = getCurrencyDecimals(currencyCode);
  return Math.round(majorAmount * 10 ** decimals);
}

export function fromMinorUnits(minorAmount: number, currencyCode: string): number {
  const decimals = getCurrencyDecimals(currencyCode);
  return minorAmount / 10 ** decimals;
}

export function formatMoney(minorAmount: number, currencyCode: string): string {
  const value = fromMinorUnits(minorAmount, currencyCode);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: getCurrencyDecimals(currencyCode),
      maximumFractionDigits: getCurrencyDecimals(currencyCode),
    }).format(value);
  } catch {
    return `${currencyCode} ${value.toFixed(getCurrencyDecimals(currencyCode))}`;
  }
}

export interface ExpenseSummary {
  currency: string;
  totalIncomeMinor: number;
  totalExpenseMinor: number;
  netBalanceMinor: number;
  monthlyBudgetMinor: number;
  remainingBudgetMinor: number;
  budgetUsedPercent: number;
  byCategoryMinor: Record<string, number>;
  overBudgetCategories: string[];
}

export function summarizeExpenses(
  transactions: Transaction[],
  currency: string,
  monthlyBudgetMinor: number,
  categoryBudgets: CategoryBudget[],
  monthPrefix?: string, // YYYY-MM
): ExpenseSummary {
  const relevant = transactions.filter(
    (t) => t.currency === currency && (!monthPrefix || t.date.startsWith(monthPrefix)),
  );

  let totalIncomeMinor = 0;
  let totalExpenseMinor = 0;
  const byCategoryMinor: Record<string, number> = {};

  for (const tx of relevant) {
    if (tx.type === 'income') {
      totalIncomeMinor += tx.amountMinor;
    } else {
      totalExpenseMinor += tx.amountMinor;
      byCategoryMinor[tx.category] = (byCategoryMinor[tx.category] ?? 0) + tx.amountMinor;
    }
  }

  const remainingBudgetMinor = monthlyBudgetMinor - totalExpenseMinor;
  const budgetUsedPercent =
    monthlyBudgetMinor > 0 ? Number(((totalExpenseMinor / monthlyBudgetMinor) * 100).toFixed(1)) : 0;

  const overBudgetCategories = categoryBudgets
    .filter((b) => b.currency === currency && b.limitMinor > 0 && (byCategoryMinor[b.category] ?? 0) > b.limitMinor)
    .map((b) => b.category);

  return {
    currency,
    totalIncomeMinor,
    totalExpenseMinor,
    netBalanceMinor: totalIncomeMinor - totalExpenseMinor,
    monthlyBudgetMinor,
    remainingBudgetMinor,
    budgetUsedPercent,
    byCategoryMinor,
    overBudgetCategories,
  };
}

export function exportTransactionsToCSV(transactions: Transaction[]): string {
  const header = ['Date', 'Type', 'Category', 'Amount', 'Currency', 'Recurring', 'Note'];
  const rows = transactions.map((t) => [
    t.date,
    t.type,
    t.category,
    String(fromMinorUnits(t.amountMinor, t.currency)),
    t.currency,
    t.recurring ? t.recurrenceInterval || 'yes' : 'no',
    `"${(t.note || '').replace(/"/g, '""')}"`,
  ]);
  return [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
