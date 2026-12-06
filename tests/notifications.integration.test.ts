import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { changeChore, createChore } from '../src/lib/server/chores';
import { createEvent } from '../src/lib/server/calendar';
import { createExpense } from '../src/lib/server/expenses';
import {
  dismissNotification,
  listNotifications,
  notificationBadgeCount,
  restoreDismissedNotifications,
  updateNotificationPreferences
} from '../src/lib/server/notifications';

async function setupDb() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const id of ['parent', 'kid', 'outsider']) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, id, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Home');
  db.prepare('INSERT INTO household VALUES (?, ?)').run('other', 'Other');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'kid')").run('kid', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('outsider', 'other');
  return db;
}

it('aggregates role-scoped reminders, supports per-user preferences and dismissals, and enforces household auth', async () => {
  const db = await setupDb();
  try {
    const today = '2026-04-10';
    const choreId = createChore(db, 'parent', 'home', { assigneeId: 'kid', title: 'Feed dog', dueDate: today, rewardCents: 200 });
    changeChore(db, 'kid', 'home', choreId, 'submit');

    createExpense(db, 'parent', 'home', {
      title: 'Electric bill',
      amountCents: 12000,
      dueDate: '2026-04-12',
      cadence: 'once',
      payee: 'City Power',
      category: 'Utilities',
      notes: ''
    });

    createEvent(db, 'parent', 'home', {
      title: 'Family movie night',
      date: today,
      allDay: true
    });

    expect(() => listNotifications(db, 'outsider', 'home', today)).toThrow('Not authorized');

    const parentFeed = listNotifications(db, 'parent', 'home', today);
    expect(parentFeed.items.map(item => item.kind)).toEqual(['chore-review', 'bill-upcoming', 'event-today']);
    expect(notificationBadgeCount(db, 'parent', 'home', today)).toBe(3);

    // Kid only sees today's event — never chore reviews or bills
    const kidFeed = listNotifications(db, 'kid', 'home', today);
    expect(kidFeed.items.map(item => item.kind)).toEqual(['event-today']);
    expect(notificationBadgeCount(db, 'kid', 'home', today)).toBe(1);

    // Dismissing an event reminder hides it for parent only, not kid
    const eventKey = parentFeed.items.find(item => item.kind === 'event-today')!.key;
    dismissNotification(db, 'parent', 'home', eventKey);
    expect(listNotifications(db, 'parent', 'home', today).items.map(i => i.kind)).toEqual(['chore-review', 'bill-upcoming']);
    expect(listNotifications(db, 'kid', 'home', today).items.map(i => i.kind)).toEqual(['event-today']);

    // Restoring dismissed reminders brings it back
    restoreDismissedNotifications(db, 'parent', 'home');
    expect(listNotifications(db, 'parent', 'home', today).items).toHaveLength(3);

    // Preferences toggle bills off
    updateNotificationPreferences(db, 'parent', 'home', {
      choreReviews: true,
      billsDue: false,
      billsLeadDays: 5,
      payday: true,
      eventsToday: true
    });
    const afterPrefs = listNotifications(db, 'parent', 'home', today);
    expect(afterPrefs.items.map(i => i.kind)).toEqual(['chore-review', 'event-today']);
    expect(afterPrefs.preferences.billsDue).toBe(false);
    expect(afterPrefs.preferences.billsLeadDays).toBe(5);
  } finally {
    db.close();
  }
});
