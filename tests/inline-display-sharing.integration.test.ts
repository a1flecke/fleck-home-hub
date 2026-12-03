import { afterEach, describe, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { getIdentityServices } from '../src/lib/server/runtime';
import { displayData } from '../src/lib/server/display';
import { actions as calendarActions, load as loadCalendar } from '../src/routes/calendar/+page.server';
import { actions as dashboardActions } from '../src/routes/dashboard/+page.server';
import { actions as choreWeekActions } from '../src/routes/chores/week/+page.server';

vi.mock('../src/lib/server/runtime', () => ({ getIdentityServices: vi.fn() }));
afterEach(() => vi.resetAllMocks());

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

function useSession(db: Database.Database, userId = 'parent') {
  vi.mocked(getIdentityServices).mockReturnValue({
    auth: { api: { getSession: async () => ({ user: { id: userId, name: userId } }) } },
    db,
    origin
  } as unknown as ReturnType<typeof getIdentityServices>);
}

function formRequest(path: string, fields: Record<string, string>) {
  return new Request(`${origin}${path}`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields)
  });
}

describe('inline display sharing for calendar events and chores (#174)', () => {
  it('shares a calendar event on the family display when shared=yes is submitted and unshares on edit', async () => {
    const db = await setup();
    try {
      useSession(db, 'parent');
      await expect((calendarActions.saveEvent as (e: { request: Request; url: URL }) => Promise<unknown>)({
        request: formRequest('/calendar?/saveEvent&date=2099-04-10&view=day', {
          title: 'Soccer practice',
          date: '2099-04-10',
          allDay: 'on',
          shared: 'yes'
        }),
        url: new URL(`${origin}/calendar?date=2099-04-10&view=day`)
      })).rejects.toMatchObject({ status: 303 });

      const shared = displayData(db, 'parent', 'home', '2099-04-10', '2099-04-16');
      expect(shared.events.map(e => e.title)).toEqual(['Soccer practice']);

      const loaded = await (loadCalendar as (e: { request: Request; url: URL }) => Promise<{ events: Array<{ id: string; title: string; shared?: boolean }> }>)({
        request: new Request(`${origin}/calendar?date=2099-04-10&view=day`),
        url: new URL(`${origin}/calendar?date=2099-04-10&view=day`)
      });
      expect(loaded.events[0]).toMatchObject({ title: 'Soccer practice', shared: true });

      // Edit from the form with shared unchecked removes it from display.
      await expect((calendarActions.saveEvent as (e: { request: Request; url: URL }) => Promise<unknown>)({
        request: formRequest('/calendar?/saveEvent&date=2099-04-10&view=day', {
          id: loaded.events[0].id,
          title: 'Soccer practice',
          date: '2099-04-10',
          allDay: 'on',
          sharedField: '1'
        }),
        url: new URL(`${origin}/calendar?date=2099-04-10&view=day`)
      })).rejects.toMatchObject({ status: 303 });

      expect(displayData(db, 'parent', 'home', '2099-04-10', '2099-04-16').events).toEqual([]);
    } finally { db.close(); }
  });

  it('shares a chore on the family display when created with shared=yes from dashboard or chore week', async () => {
    const db = await setup();
    try {
      useSession(db, 'parent');
      await expect((dashboardActions.create as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/dashboard?/create', {
          title: 'Take out trash',
          assignee: 'kid',
          dueDate: '2099-04-10',
          shared: 'yes'
        })
      })).rejects.toMatchObject({ status: 303 });

      await expect((choreWeekActions.create as (e: { request: Request; url: URL }) => Promise<unknown>)({
        request: formRequest('/chores/week?/create&week=2099-04-05&date=2099-04-10', {
          title: 'Feed the dog',
          assignee: 'kid',
          dueDate: '2099-04-10',
          shared: 'yes'
        }),
        url: new URL(`${origin}/chores/week?week=2099-04-05&date=2099-04-10`)
      })).rejects.toMatchObject({ status: 303 });

      const shared = displayData(db, 'parent', 'home', '2099-04-10', '2099-04-16');
      expect(shared.chores.map(c => c.title).sort()).toEqual(['Feed the dog', 'Take out trash']);
    } finally { db.close(); }
  });
});
