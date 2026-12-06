import { addCalendarDays } from '../calendar/dates';
import { formatShortDate } from '../dates/format';

export type NotificationKind = 'chore-review' | 'bill-overdue' | 'bill-upcoming' | 'payday' | 'event-today';
export type NotificationSeverity = 'urgent' | 'soon' | 'info';

export type NotificationHref = '/verify' | '/expenses' | '/calendar' | `/calendar?${string}`;

export type NotificationItem = {
  key: string;
  kind: NotificationKind;
  severity: NotificationSeverity;
  title: string;
  detail: string;
  href: NotificationHref;
  actionLabel: string;
  dismissible: boolean;
};

export type NotificationPreferences = {
  choreReviews: boolean;
  billsDue: boolean;
  billsLeadDays: number;
  payday: boolean;
  eventsToday: boolean;
};

export const defaultNotificationPreferences: NotificationPreferences = {
  choreReviews: true,
  billsDue: true,
  billsLeadDays: 7,
  payday: true,
  eventsToday: true
};

export type NotificationBillInput = {
  id: string;
  title: string;
  dueDate: string;
  amountCents: number;
};

export type NotificationEventInput = {
  id: string;
  title: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
};

const severityOrder: Record<NotificationSeverity, number> = {
  urgent: 0,
  soon: 1,
  info: 2
};

function formatDollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function buildNotifications(input: {
  role: 'parent' | 'kid';
  today: string;
  preferences: NotificationPreferences;
  dismissedKeys: ReadonlySet<string>;
  pendingReviewCount: number;
  overdueBills: readonly NotificationBillInput[];
  upcomingBills: readonly NotificationBillInput[];
  nextPaydayDate: string | null;
  todayEvents: readonly NotificationEventInput[];
}): NotificationItem[] {
  const items: NotificationItem[] = [];
  const { role, today, preferences, dismissedKeys } = input;

  if (role === 'parent') {
    if (preferences.choreReviews && input.pendingReviewCount > 0) {
      const count = input.pendingReviewCount;
      items.push({
        key: 'chore-review',
        kind: 'chore-review',
        severity: 'urgent',
        title: `${count} ${count === 1 ? 'chore submission' : 'chore submissions'} waiting for review`,
        detail: 'Verify completed chores or return them for rework.',
        href: '/verify',
        actionLabel: 'Review chores',
        dismissible: false
      });
    }

    if (preferences.billsDue) {
      for (const bill of input.overdueBills) {
        const key = `bill-overdue:${bill.id}:${bill.dueDate}`;
        if (dismissedKeys.has(key)) continue;
        items.push({
          key,
          kind: 'bill-overdue',
          severity: 'urgent',
          title: `Overdue bill: ${bill.title}`,
          detail: `${formatDollars(bill.amountCents)} was due ${formatShortDate(bill.dueDate)}.`,
          href: '/expenses',
          actionLabel: 'View expenses',
          dismissible: true
        });
      }

      for (const bill of input.upcomingBills) {
        const key = `bill-upcoming:${bill.id}:${bill.dueDate}`;
        if (dismissedKeys.has(key)) continue;
        const when = bill.dueDate === today ? 'today' : formatShortDate(bill.dueDate);
        items.push({
          key,
          kind: 'bill-upcoming',
          severity: 'soon',
          title: `Bill due soon: ${bill.title}`,
          detail: `${formatDollars(bill.amountCents)} due ${when}.`,
          href: '/expenses',
          actionLabel: 'View expenses',
          dismissible: true
        });
      }
    }

    if (preferences.payday && input.nextPaydayDate) {
      const tomorrow = addCalendarDays(today, 1);
      if (input.nextPaydayDate === today || input.nextPaydayDate === tomorrow) {
        const key = `payday:${input.nextPaydayDate}`;
        if (!dismissedKeys.has(key)) {
          const isToday = input.nextPaydayDate === today;
          items.push({
            key,
            kind: 'payday',
            severity: 'info',
            title: isToday ? 'Payday is today' : 'Payday is tomorrow',
            detail: 'Review verified balances and record any payouts.',
            href: '/verify',
            actionLabel: 'Open balances',
            dismissible: true
          });
        }
      }
    }
  }

  if (preferences.eventsToday) {
    for (const event of input.todayEvents) {
      const key = `event:${event.id}:${event.date}`;
      if (dismissedKeys.has(key)) continue;
      const timeText = event.allDay ? 'All day' : `${event.startTime ?? ''}–${event.endTime ?? ''}`;
      items.push({
        key,
        kind: 'event-today',
        severity: 'info',
        title: `Today: ${event.title}`,
        detail: timeText,
        href: `/calendar?date=${encodeURIComponent(event.date)}&view=day`,
        actionLabel: 'Open calendar',
        dismissible: true
      });
    }
  }

  return items.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}
