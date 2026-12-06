import type Database from 'better-sqlite3';
import { addCalendarDays } from '../calendar/dates';
import { nextPayday } from '../earnings/payday';
import {
  buildNotifications,
  defaultNotificationPreferences,
  type NotificationBillInput,
  type NotificationItem,
  type NotificationPreferences
} from '../notifications/domain';
import { listUpcomingEvents } from './calendar';
import { listExpenses } from './expenses';
import { listExpensePayments } from './expense-payments';

const MAX_LEAD_DAYS = 30;
const OVERDUE_LOOKBACK_DAYS = 90;

function requireMember(db: Database.Database, actor: string, household: string): 'parent' | 'kid' {
  const row = db.prepare('SELECT role FROM active_membership WHERE user_id = ? AND household_id = ?').get(actor, household) as { role: 'parent' | 'kid' } | undefined;
  if (!row) throw new Error('Not authorized');
  return row.role;
}

export function getNotificationPreferences(db: Database.Database, actor: string, household: string): NotificationPreferences {
  requireMember(db, actor, household);
  const row = db.prepare(
    'SELECT chore_reviews, bills_due, bills_lead_days, payday, events_today FROM notification_preference WHERE user_id = ? AND household_id = ?'
  ).get(actor, household) as {
    chore_reviews: number;
    bills_due: number;
    bills_lead_days: number;
    payday: number;
    events_today: number;
  } | undefined;
  if (!row) return { ...defaultNotificationPreferences };
  return {
    choreReviews: Boolean(row.chore_reviews),
    billsDue: Boolean(row.bills_due),
    billsLeadDays: row.bills_lead_days,
    payday: Boolean(row.payday),
    eventsToday: Boolean(row.events_today)
  };
}

export function updateNotificationPreferences(
  db: Database.Database,
  actor: string,
  household: string,
  input: NotificationPreferences
): void {
  const leadDays = Math.trunc(Number(input.billsLeadDays));
  if (!Number.isInteger(leadDays) || leadDays < 0 || leadDays > MAX_LEAD_DAYS) {
    throw new Error('Bill reminder window must be between 0 and 30 days');
  }
  const now = new Date().toISOString();
  db.transaction(() => {
    requireMember(db, actor, household);
    db.prepare(`
      INSERT INTO notification_preference (user_id, household_id, chore_reviews, bills_due, bills_lead_days, payday, events_today, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, household_id) DO UPDATE SET
        chore_reviews = excluded.chore_reviews,
        bills_due = excluded.bills_due,
        bills_lead_days = excluded.bills_lead_days,
        payday = excluded.payday,
        events_today = excluded.events_today,
        updated_at = excluded.updated_at
    `).run(
      actor,
      household,
      Number(Boolean(input.choreReviews)),
      Number(Boolean(input.billsDue)),
      leadDays,
      Number(Boolean(input.payday)),
      Number(Boolean(input.eventsToday)),
      now
    );
  }).immediate();
}

export function dismissNotification(db: Database.Database, actor: string, household: string, reminderKey: string): void {
  const key = reminderKey.trim();
  if (!key || key.length > 200 || key === 'chore-review') {
    throw new Error('Invalid reminder key');
  }
  const now = new Date().toISOString();
  db.transaction(() => {
    requireMember(db, actor, household);
    db.prepare(
      'INSERT OR REPLACE INTO notification_dismissal (user_id, household_id, reminder_key, dismissed_at) VALUES (?, ?, ?, ?)'
    ).run(actor, household, key, now);
  }).immediate();
}

export function restoreDismissedNotifications(db: Database.Database, actor: string, household: string): void {
  db.transaction(() => {
    requireMember(db, actor, household);
    db.prepare('DELETE FROM notification_dismissal WHERE user_id = ? AND household_id = ?').run(actor, household);
  }).immediate();
}

export function listNotifications(
  db: Database.Database,
  actor: string,
  household: string,
  today: string
): { items: NotificationItem[]; count: number; preferences: NotificationPreferences; dismissedCount: number } {
  const role = requireMember(db, actor, household);
  const preferences = getNotificationPreferences(db, actor, household);
  const dismissedRows = db.prepare(
    'SELECT reminder_key FROM notification_dismissal WHERE user_id = ? AND household_id = ?'
  ).pluck().all(actor, household) as string[];
  const dismissedKeys = new Set(dismissedRows);

  let pendingReviewCount = 0;
  let overdueBills: NotificationBillInput[] = [];
  let upcomingBills: NotificationBillInput[] = [];
  let nextPaydayDate: string | null = null;

  if (role === 'parent') {
    if (preferences.choreReviews) {
      pendingReviewCount = (db.prepare(
        "SELECT COUNT(*) AS total FROM chore WHERE household_id = ? AND status = 'pending_verification' AND cancelled_at IS NULL"
      ).get(household) as { total: number }).total;
    }

    if (preferences.billsDue) {
      const overdueFrom = addCalendarDays(today, -OVERDUE_LOOKBACK_DAYS);
      const overdueThrough = addCalendarDays(today, -1);
      const upcomingThrough = addCalendarDays(today, preferences.billsLeadDays);
      const past = listExpenses(db, actor, household, overdueFrom, overdueThrough);
      const upcoming = listExpenses(db, actor, household, today, upcomingThrough);
      const payments = [
        ...listExpensePayments(db, actor, household, overdueFrom, overdueThrough),
        ...listExpensePayments(db, actor, household, today, upcomingThrough)
      ];
      const paidKeys = new Set(
        payments
          .filter(payment => !payment.reversedAt)
          .map(payment => `${payment.expenseId}/${payment.scheduledDate}`)
      );

      overdueBills = past
        .filter(item => !paidKeys.has(`${item.id}/${item.date}`))
        .map(item => ({ id: item.id, title: item.title, dueDate: item.date, amountCents: item.amountCents }));
      upcomingBills = upcoming
        .filter(item => !paidKeys.has(`${item.id}/${item.date}`))
        .map(item => ({ id: item.id, title: item.title, dueDate: item.date, amountCents: item.amountCents }));
    }

    if (preferences.payday) {
      const schedule = db.prepare('SELECT anchor_date, cadence_days FROM payday_schedule WHERE household_id = ?')
        .get(household) as { anchor_date: string; cadence_days: number } | undefined;
      if (schedule) {
        try {
          nextPaydayDate = nextPayday(today, schedule.anchor_date, schedule.cadence_days);
        } catch { nextPaydayDate = null; }
      }
    }
  }

  const todayEvents = preferences.eventsToday
    ? listUpcomingEvents(db, actor, household, today, today)
    : [];

  const items = buildNotifications({
    role,
    today,
    preferences,
    dismissedKeys,
    pendingReviewCount,
    overdueBills,
    upcomingBills,
    nextPaydayDate,
    todayEvents
  });

  return {
    items,
    count: items.length,
    preferences,
    dismissedCount: dismissedKeys.size
  };
}

export function notificationBadgeCount(db: Database.Database, actor: string, household: string, today: string): number {
  return listNotifications(db, actor, household, today).count;
}
