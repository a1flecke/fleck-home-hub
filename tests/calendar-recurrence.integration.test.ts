import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import {
  cancelOccurrence,
  createEvent,
  findSavedEventElsewhere,
  hasEventOccurrence,
  listEvents,
  updateEvent
} from '../src/lib/server/calendar';
import { displayChoices } from '../src/lib/server/display';

async function setupDb() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const id of ['parent', 'kid']) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, id, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Synthetic');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'kid')").run('kid', 'home');
  return db;
}

it('creates, lists, updates, and cancels single occurrences of biweekly, monthly, and yearly events', async () => {
  const db = await setupDb();
  try {
    const biweeklyId = createEvent(db, 'parent', 'home', {
      title: 'Recycling pickup',
      date: '2026-04-01',
      allDay: true,
      recurrence: 'biweekly',
      weekdays: [3]
    });
    const monthlyId = createEvent(db, 'parent', 'home', {
      title: 'Rent check',
      date: '2026-01-31',
      allDay: true,
      recurrence: 'monthly'
    });
    const yearlyId = createEvent(db, 'parent', 'home', {
      title: 'Family anniversary',
      date: '2024-02-29',
      allDay: true,
      recurrence: 'yearly'
    });

    expect(
      listEvents(db, 'parent', 'home', '2026-04-01', '2026-04-30')
        .filter(e => e.id === biweeklyId)
        .map(e => ({ date: e.date, recurrence: e.recurrence }))
    ).toEqual([
      { date: '2026-04-01', recurrence: 'biweekly' },
      { date: '2026-04-15', recurrence: 'biweekly' },
      { date: '2026-04-29', recurrence: 'biweekly' }
    ]);

    expect(
      listEvents(db, 'parent', 'home', '2026-02-01', '2026-04-30')
        .filter(e => e.id === monthlyId)
        .map(e => e.date)
    ).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']);

    expect(
      listEvents(db, 'parent', 'home', '2026-02-01', '2026-03-10')
        .filter(e => e.id === yearlyId)
        .map(e => e.date)
    ).toEqual(['2026-02-28']);

    // Cancel a single monthly occurrence and verify it disappears while others remain
    cancelOccurrence(db, 'parent', 'home', monthlyId, '2026-02-28');
    expect(hasEventOccurrence(db, 'parent', 'home', monthlyId, '2026-02-28')).toBe(false);
    expect(hasEventOccurrence(db, 'parent', 'home', monthlyId, '2026-03-31')).toBe(true);

    // Cancelling a non-matching biweekly date is rejected
    expect(() => cancelOccurrence(db, 'parent', 'home', biweeklyId, '2026-04-08')).toThrow();
    cancelOccurrence(db, 'parent', 'home', biweeklyId, '2026-04-15');
    expect(
      listEvents(db, 'parent', 'home', '2026-04-01', '2026-04-30')
        .filter(e => e.id === biweeklyId)
        .map(e => e.date)
    ).toEqual(['2026-04-01', '2026-04-29']);

    // findSavedEventElsewhere finds next yearly occurrence when outside viewed range
    expect(findSavedEventElsewhere(db, 'parent', 'home', yearlyId, { start: '2026-06-01', end: '2026-06-30' })).toBe('2027-02-28');

    // displayChoices includes monthly/yearly repeating events in window
    const choices = displayChoices(db, 'parent', 'home', '2026-02-25', '2026-03-03', 1);
    expect(choices.window.events.some(e => e.id === yearlyId && e.repeats === 1)).toBe(true);
  } finally {
    db.close();
  }
});

it('supports multi-day non-repeating events and rejects invalid recurrence/span combinations', async () => {
  const db = await setupDb();
  try {
    // Reject spanEndDate before startDate
    expect(() =>
      createEvent(db, 'parent', 'home', {
        title: 'Bad trip',
        date: '2026-07-05',
        spanEndDate: '2026-07-03',
        allDay: true
      })
    ).toThrow();

    // Reject spanEndDate combined with recurrence
    expect(() =>
      createEvent(db, 'parent', 'home', {
        title: 'Bad combo',
        date: '2026-07-05',
        spanEndDate: '2026-07-07',
        recurrence: 'monthly',
        allDay: true
      })
    ).toThrow();

    // Reject biweekly with zero occurrences in bounded range
    expect(() =>
      createEvent(db, 'parent', 'home', {
        title: 'Empty biweekly',
        date: '2026-04-02',
        endDate: '2026-04-10',
        recurrence: 'biweekly',
        weekdays: [1],
        allDay: true
      })
    ).toThrow();

    const tripId = createEvent(db, 'parent', 'home', {
      title: 'Beach vacation',
      date: '2026-07-02',
      spanEndDate: '2026-07-05',
      allDay: true,
      participants: ['parent', 'kid']
    });

    // Appears on every day in the span, including when query starts mid-span
    expect(
      listEvents(db, 'kid', 'home', '2026-07-04', '2026-07-10').map(e => ({
        date: e.date,
        seriesDate: e.seriesDate,
        spanEndDate: e.spanEndDate
      }))
    ).toEqual([
      { date: '2026-07-04', seriesDate: '2026-07-02', spanEndDate: '2026-07-05' },
      { date: '2026-07-05', seriesDate: '2026-07-02', spanEndDate: '2026-07-05' }
    ]);

    // Single-occurrence cancel is still forbidden on multi-day one-off events
    expect(() => cancelOccurrence(db, 'parent', 'home', tripId, '2026-07-04')).toThrow();

    // findSavedEventElsewhere recognizes overlap when viewed range hits mid-span
    expect(findSavedEventElsewhere(db, 'parent', 'home', tripId, { start: '2026-07-04', end: '2026-07-04' })).toBeNull();
    expect(findSavedEventElsewhere(db, 'parent', 'home', tripId, { start: '2026-07-10', end: '2026-07-10' })).toBe('2026-07-02');

    // Update multi-day trip to a shorter span
    updateEvent(db, 'parent', 'home', tripId, {
      title: 'Short beach trip',
      date: '2026-07-02',
      spanEndDate: '2026-07-03',
      allDay: true
    });
    expect(listEvents(db, 'parent', 'home', '2026-07-01', '2026-07-06').map(e => e.date)).toEqual(['2026-07-02', '2026-07-03']);
  } finally {
    db.close();
  }
});
