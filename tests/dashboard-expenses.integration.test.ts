import { afterEach, describe, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { getIdentityServices } from '../src/lib/server/runtime';
import { createExpense } from '../src/lib/server/expenses';
import { recordExpensePayment, reverseExpensePayment } from '../src/lib/server/expense-payments';
import { dashboardExpenseSummary } from '../src/lib/server/my-day';
import { load as loadDashboard } from '../src/routes/dashboard/+page.server';

vi.mock('../src/lib/server/runtime', () => ({ getIdentityServices: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

const origin = 'http://localhost';

async function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const [id, name] of [['parent', 'Parent One'], ['kid', 'Kid One']] as const) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, name, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Fleck Home');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('parent', 'home', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('kid', 'home', 'kid');
  db.prepare('INSERT INTO household_settings (household_id, timezone) VALUES (?, ?)').run('home', 'America/Chicago');
  return db;
}

function useSession(db: Database.Database, user: { id: string; name: string }) {
  vi.mocked(getIdentityServices).mockReturnValue({
    auth: {
      api: {
        getSession: async () => ({
          user,
          session: { id: 'sess-1', token: 'tok-1', createdAt: new Date(), expiresAt: new Date(Date.now() + 86_400_000) }
        })
      }
    },
    db,
    origin
  } as unknown as ReturnType<typeof getIdentityServices>);
}

describe('Dashboard expense summary (#172)', () => {
  it('summarizes overdue and next-7-day unpaid bills, excluding paid bills and restoring reversed ones', async () => {
    const db = await setup();
    try {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-15T15:00:00.000Z')); // 2026-11-15 in America/Chicago
      const today = '2026-11-15';

      // Overdue unpaid bill
      createExpense(db, 'parent', 'home', { title: 'Water bill', amountCents: 6500, dueDate: '2026-11-10', cadence: 'once', payee: 'City Water', category: 'Utilities', notes: '' });
      // Overdue paid bill (should be excluded)
      const paidId = createExpense(db, 'parent', 'home', { title: 'Trash bill', amountCents: 3000, dueDate: '2026-11-12', cadence: 'once', payee: '', category: '', notes: '' });
      recordExpensePayment(db, 'parent', 'home', { expenseId: paidId, scheduledDate: '2026-11-12', paidDate: '2026-11-12', amountCents: 3000, note: '', requestId: 'req-paid' });
      // Upcoming bill with reversed payment (should be included again)
      const reversedId = createExpense(db, 'parent', 'home', { title: 'Internet', amountCents: 8000, dueDate: '2026-11-17', cadence: 'once', payee: '', category: '', notes: '' });
      const paymentId = recordExpensePayment(db, 'parent', 'home', { expenseId: reversedId, scheduledDate: '2026-11-17', paidDate: '2026-11-15', amountCents: 8000, note: '', requestId: 'req-rev' });
      reverseExpensePayment(db, 'parent', 'home', paymentId, 'Wrong date');
      // Outside 7-day window (should be excluded)
      createExpense(db, 'parent', 'home', { title: 'Future rent', amountCents: 150000, dueDate: '2026-11-25', cadence: 'once', payee: '', category: '', notes: '' });

      const summary = dashboardExpenseSummary(db, 'parent', 'home', today);
      expect(summary.overdueCount).toBe(1);
      expect(summary.overdueCents).toBe(6500);
      expect(summary.upcomingCount).toBe(1);
      expect(summary.upcomingCents).toBe(8000);
      expect(summary.items).toEqual([
        { id: expect.any(String), title: 'Water bill', date: '2026-11-10', amountCents: 6500, overdue: true },
        { id: reversedId, title: 'Internet', date: '2026-11-17', amountCents: 8000, overdue: false }
      ]);
    } finally { db.close(); }
  });

  it('bounds preview items to 5 while preserving full overdue and upcoming totals', async () => {
    const db = await setup();
    try {
      const today = '2026-11-15';
      for (let i = 0; i < 7; i++) {
        createExpense(db, 'parent', 'home', {
          title: `Bill ${i + 1}`,
          amountCents: 1000,
          dueDate: `2026-11-${String(15 + (i % 6)).padStart(2, '0')}`,
          cadence: 'once',
          payee: '',
          category: '',
          notes: ''
        });
      }
      const summary = dashboardExpenseSummary(db, 'parent', 'home', today);
      expect(summary.upcomingCount).toBe(7);
      expect(summary.upcomingCents).toBe(7000);
      expect(summary.items).toHaveLength(5);
    } finally { db.close(); }
  });

  it('projects expenseSummary on /dashboard only for parents and returns null for kids', async () => {
    const db = await setup();
    try {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-15T15:00:00.000Z'));
      createExpense(db, 'parent', 'home', { title: 'Electric bill', amountCents: 12000, dueDate: '2026-11-18', cadence: 'once', payee: '', category: '', notes: '' });

      useSession(db, { id: 'parent', name: 'Parent One' });
      const parentData = await (loadDashboard as (e: { request: Request; url: URL }) => Promise<{ expenseSummary: { upcomingCount: number; upcomingCents: number } | null }>)({
        request: new Request(`${origin}/dashboard`),
        url: new URL(`${origin}/dashboard`)
      });
      expect(parentData.expenseSummary).toMatchObject({ upcomingCount: 1, upcomingCents: 12000 });

      useSession(db, { id: 'kid', name: 'Kid One' });
      const kidData = await (loadDashboard as (e: { request: Request; url: URL }) => Promise<{ expenseSummary: unknown }>)({
        request: new Request(`${origin}/dashboard`),
        url: new URL(`${origin}/dashboard`)
      });
      expect(kidData.expenseSummary).toBeNull();
    } finally { db.close(); }
  });
});
