import { describe, expect, it } from 'vitest';
import {
  summarizeExpensesByCategory,
  summarizeExpensesByMonth
} from '../src/lib/expenses/summary';

describe('expense category breakdown and monthly cash-flow summary', () => {
  const occurrences = [
    { id: 'e1', date: '2026-04-05', amountCents: 15000, category: 'Utilities' },
    { id: 'e2', date: '2026-04-12', amountCents: 8000, category: 'Utilities' },
    { id: 'e3', date: '2026-04-20', amountCents: 20000, category: 'Housing' },
    { id: 'e4', date: '2026-05-05', amountCents: 15000, category: 'Utilities' },
    { id: 'e5', date: '2026-05-15', amountCents: 5000, category: null }
  ];

  const payments = [
    { expenseId: 'e1', scheduledDate: '2026-04-05', amountCents: 15000, reversedAt: null },
    { expenseId: 'e2', scheduledDate: '2026-04-12', amountCents: 8000, reversedAt: '2026-04-13T00:00:00Z' }, // reversed: ignored
    { expenseId: 'e3', scheduledDate: '2026-04-20', amountCents: 21000, reversedAt: null } // paid slightly over planned
  ];

  it('aggregates planned, recorded paid, and remaining amounts per category while ignoring reversed payments', () => {
    expect(summarizeExpensesByCategory(occurrences, payments)).toEqual([
      { category: 'Utilities', plannedCents: 38000, paidCents: 15000, remainingCents: 23000, count: 3 },
      { category: 'Housing', plannedCents: 20000, paidCents: 21000, remainingCents: 0, count: 1 },
      { category: 'Uncategorized', plannedCents: 5000, paidCents: 0, remainingCents: 5000, count: 1 }
    ]);
  });

  it('aggregates monthly cash-flow chronologically across a multi-month range', () => {
    expect(summarizeExpensesByMonth(occurrences, payments)).toEqual([
      { month: '2026-04', label: 'April 2026', plannedCents: 43000, paidCents: 36000, remainingCents: 7000, count: 3 },
      { month: '2026-05', label: 'May 2026', plannedCents: 20000, paidCents: 0, remainingCents: 20000, count: 2 }
    ]);
  });

  it('returns empty arrays when there are no occurrences or payments', () => {
    expect(summarizeExpensesByCategory([], [])).toEqual([]);
    expect(summarizeExpensesByMonth([], [])).toEqual([]);
  });
});
