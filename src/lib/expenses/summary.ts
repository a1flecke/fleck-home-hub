export type SummaryOccurrenceInput = {
  id: string;
  date: string;
  amountCents: number;
  category: string | null;
};

export type SummaryPaymentInput = {
  expenseId: string;
  scheduledDate: string;
  amountCents: number;
  reversedAt: string | null;
};

export type CategorySummary = {
  category: string;
  plannedCents: number;
  paidCents: number;
  remainingCents: number;
  count: number;
};

export type MonthlySummary = {
  month: string;
  label: string;
  plannedCents: number;
  paidCents: number;
  remainingCents: number;
  count: number;
};

const UNCATEGORIZED = 'Uncategorized';
const monthFormatter = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

function categoryLabel(raw: string | null): string {
  const trimmed = raw?.trim() ?? '';
  return trimmed || UNCATEGORIZED;
}

function monthLabel(ym: string): string {
  return monthFormatter.format(new Date(`${ym}-01T00:00:00Z`));
}

export function summarizeExpensesByCategory(
  occurrences: readonly SummaryOccurrenceInput[],
  payments: readonly SummaryPaymentInput[]
): CategorySummary[] {
  const categoryByOccurrence = new Map<string, string>();
  const totals = new Map<string, { plannedCents: number; paidCents: number; count: number }>();

  const ensure = (category: string) => {
    let entry = totals.get(category);
    if (!entry) {
      entry = { plannedCents: 0, paidCents: 0, count: 0 };
      totals.set(category, entry);
    }
    return entry;
  };

  for (const occ of occurrences) {
    const category = categoryLabel(occ.category);
    categoryByOccurrence.set(`${occ.id}/${occ.date}`, category);
    const entry = ensure(category);
    entry.plannedCents += occ.amountCents;
    entry.count += 1;
  }

  for (const payment of payments) {
    if (payment.reversedAt) continue;
    const category = categoryByOccurrence.get(`${payment.expenseId}/${payment.scheduledDate}`) ?? UNCATEGORIZED;
    const entry = ensure(category);
    entry.paidCents += payment.amountCents;
  }

  return [...totals.entries()]
    .map(([category, data]) => ({
      category,
      plannedCents: data.plannedCents,
      paidCents: data.paidCents,
      remainingCents: Math.max(0, data.plannedCents - data.paidCents),
      count: data.count
    }))
    .sort((a, b) =>
      b.plannedCents - a.plannedCents
      || Number(a.category === UNCATEGORIZED) - Number(b.category === UNCATEGORIZED)
      || a.category.localeCompare(b.category)
    );
}

export function summarizeExpensesByMonth(
  occurrences: readonly SummaryOccurrenceInput[],
  payments: readonly SummaryPaymentInput[]
): MonthlySummary[] {
  const totals = new Map<string, { plannedCents: number; paidCents: number; count: number }>();

  const ensure = (month: string) => {
    let entry = totals.get(month);
    if (!entry) {
      entry = { plannedCents: 0, paidCents: 0, count: 0 };
      totals.set(month, entry);
    }
    return entry;
  };

  for (const occ of occurrences) {
    const month = occ.date.slice(0, 7);
    const entry = ensure(month);
    entry.plannedCents += occ.amountCents;
    entry.count += 1;
  }

  for (const payment of payments) {
    if (payment.reversedAt) continue;
    const month = payment.scheduledDate.slice(0, 7);
    const entry = ensure(month);
    entry.paidCents += payment.amountCents;
  }

  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({
      month,
      label: monthLabel(month),
      plannedCents: data.plannedCents,
      paidCents: data.paidCents,
      remainingCents: Math.max(0, data.plannedCents - data.paidCents),
      count: data.count
    }));
}
