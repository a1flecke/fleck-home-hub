import { describe, expect, it } from 'vitest';
import {
  buildNotifications,
  defaultNotificationPreferences
} from '../src/lib/notifications/domain';

describe('buildNotifications', () => {
  it('builds prioritized notifications for a parent and excludes parent-only items for a kid', () => {
    const base = {
      today: '2026-04-10',
      preferences: defaultNotificationPreferences,
      dismissedKeys: new Set<string>(),
      pendingReviewCount: 2,
      overdueBills: [{ id: 'exp-1', title: 'Water', dueDate: '2026-04-08', amountCents: 4500 }],
      upcomingBills: [{ id: 'exp-2', title: 'Internet', dueDate: '2026-04-14', amountCents: 8000 }],
      nextPaydayDate: '2026-04-10',
      todayEvents: [{ id: 'evt-1', title: 'Soccer game', date: '2026-04-10', startTime: '17:00', endTime: '18:30', allDay: false }]
    };

    const parentItems = buildNotifications({ ...base, role: 'parent' });
    expect(parentItems.map(item => item.kind)).toEqual([
      'chore-review',
      'bill-overdue',
      'bill-upcoming',
      'payday',
      'event-today'
    ]);
    expect(parentItems[0].href).toBe('/verify');
    expect(parentItems[0].dismissible).toBe(false);
    expect(parentItems[1].severity).toBe('urgent');
    expect(parentItems[3].title).toContain('Payday is today');

    const kidItems = buildNotifications({ ...base, role: 'kid' });
    expect(kidItems.map(item => item.kind)).toEqual(['event-today']);
  });

  it('respects user preferences and per-key dismissals without hiding pending chore reviews', () => {
    const items = buildNotifications({
      role: 'parent',
      today: '2026-04-10',
      preferences: { ...defaultNotificationPreferences, billsDue: false, payday: true, eventsToday: true },
      dismissedKeys: new Set(['chore-review', 'event:evt-1:2026-04-10']),
      pendingReviewCount: 1,
      overdueBills: [{ id: 'exp-1', title: 'Water', dueDate: '2026-04-08', amountCents: 4500 }],
      upcomingBills: [],
      nextPaydayDate: '2026-04-11',
      todayEvents: [{ id: 'evt-1', title: 'Soccer game', date: '2026-04-10', startTime: null, endTime: null, allDay: true }]
    });

    expect(items.map(item => item.kind)).toEqual(['chore-review', 'payday']);
    expect(items[1].title).toContain('Payday is tomorrow');
  });
});
