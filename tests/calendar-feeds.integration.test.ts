import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { cancelEvent, cancelOccurrence, createEvent, listEvents } from '../src/lib/server/calendar';
import {
  addExternalFeed,
  createCalendarFeedToken,
  exportCalendarIcsByToken,
  listCalendarFeedTokens,
  listExternalFeeds,
  removeExternalFeed,
  revokeCalendarFeedToken,
  syncExternalFeed
} from '../src/lib/server/calendar-feeds';

async function setupDb() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const id of ['parent', 'parent2', 'kid', 'outsider']) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, id, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Fleck Household');
  db.prepare('INSERT INTO household VALUES (?, ?)').run('other', 'Other Household');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent2', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'kid')").run('kid', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('outsider', 'other');
  return db;
}

it('issues revocable read-only iCal feed tokens with strict parent and household boundaries', async () => {
  const db = await setupDb();
  try {
    expect(() => createCalendarFeedToken(db, 'kid', 'home', 'Kid phone')).toThrow('Not authorized');
    expect(() => createCalendarFeedToken(db, 'outsider', 'home', 'Intruder')).toThrow('Not authorized');

    const created = createCalendarFeedToken(db, 'parent', 'home', 'Apple Calendar');
    expect(created.token.length).toBeGreaterThanOrEqual(32);

    const activeId = createEvent(db, 'parent', 'home', {
      title: 'Soccer practice',
      date: '2026-04-01',
      startTime: '17:00',
      endTime: '18:30',
      allDay: false,
      recurrence: 'weekly',
      weekdays: [3]
    });
    cancelOccurrence(db, 'parent', 'home', activeId, '2026-04-08');

    const cancelledId = createEvent(db, 'parent', 'home', {
      title: 'Cancelled picnic',
      date: '2026-04-02',
      allDay: true
    });
    cancelEvent(db, 'parent', 'home', cancelledId);

    createEvent(db, 'outsider', 'other', {
      title: 'Other household secret',
      date: '2026-04-01',
      allDay: true
    });

    const ics = exportCalendarIcsByToken(db, created.token);
    expect(ics).not.toBeNull();
    expect(ics!).toContain('SUMMARY:Soccer practice');
    expect(ics!).toContain('EXDATE;TZID=America/Chicago:20260408T170000');
    expect(ics!).not.toContain('Cancelled picnic');
    expect(ics!).not.toContain('Other household secret');
    expect(ics!).not.toContain('parent@example.test');

    // Invalid token returns null
    expect(exportCalendarIcsByToken(db, 'not-a-valid-token')).toBeNull();

    // Cross-household revocation is rejected
    expect(() => revokeCalendarFeedToken(db, 'outsider', 'other', created.id)).toThrow();
    expect(() => revokeCalendarFeedToken(db, 'kid', 'home', created.id)).toThrow('Not authorized');

    // Revoking immediately invalidates the feed
    revokeCalendarFeedToken(db, 'parent', 'home', created.id);
    expect(exportCalendarIcsByToken(db, created.token)).toBeNull();
    expect(listCalendarFeedTokens(db, 'parent', 'home')[0]?.revokedAt).not.toBeNull();

    // Disabling the creating parent also immediately invalidates any active feed token
    const second = createCalendarFeedToken(db, 'parent', 'home', 'Second feed');
    expect(exportCalendarIcsByToken(db, second.token)).not.toBeNull();
    db.prepare("UPDATE membership SET disabled_at = '2026-04-01T00:00:00.000Z', disabled_by = 'parent2' WHERE user_id = 'parent' AND household_id = 'home'").run();
    expect(exportCalendarIcsByToken(db, second.token)).toBeNull();
  } finally {
    db.close();
  }
});

it('manages and syncs external .ics feeds with deduplication and safe URL enforcement', async () => {
  const db = await setupDb();
  try {
    expect(() => addExternalFeed(db, 'kid', 'home', 'School', 'https://school.example.org/cal.ics')).toThrow('Not authorized');
    expect(() => addExternalFeed(db, 'parent', 'home', 'Local', 'http://127.0.0.1/cal.ics')).toThrow();

    const feedId = addExternalFeed(db, 'parent', 'home', 'School calendar', 'https://school.example.org/cal.ics');
    expect(listExternalFeeds(db, 'parent', 'home')).toHaveLength(1);

    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//School//Test//EN',
      'BEGIN:VEVENT',
      'UID:school-holiday-1@example.org',
      'DTSTART;VALUE=DATE:20260525',
      'DTEND;VALUE=DATE:20260526',
      'SUMMARY:Memorial Day (No School)',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const mockFetch = async () => new Response(sampleIcs, { status: 200, headers: { 'content-type': 'text/calendar' } });

    const first = await syncExternalFeed(db, 'parent', 'home', feedId, mockFetch);
    expect(first).toEqual({ added: 1, skipped: 0 });
    expect(listEvents(db, 'kid', 'home', '2026-05-25', '2026-05-25').map(e => e.title)).toEqual(['Memorial Day (No School)']);

    // Second sync deduplicates cleanly without creating duplicate events
    const second = await syncExternalFeed(db, 'parent', 'home', feedId, mockFetch);
    expect(second).toEqual({ added: 0, skipped: 1 });
    expect(listEvents(db, 'kid', 'home', '2026-05-25', '2026-05-25')).toHaveLength(1);

    // Failed fetch records lastError without deleting previously synced events
    const failingFetch = async () => new Response('Server error', { status: 502 });
    await expect(syncExternalFeed(db, 'parent', 'home', feedId, failingFetch)).rejects.toThrow();
    expect(listExternalFeeds(db, 'parent', 'home')[0]?.lastError).toBeTruthy();
    expect(listEvents(db, 'kid', 'home', '2026-05-25', '2026-05-25')).toHaveLength(1);

    removeExternalFeed(db, 'parent', 'home', feedId);
    expect(listExternalFeeds(db, 'parent', 'home')).toEqual([]);
  } finally {
    db.close();
  }
});
