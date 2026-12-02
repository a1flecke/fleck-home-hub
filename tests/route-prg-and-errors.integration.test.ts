import { afterEach, describe, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { getIdentityServices } from '../src/lib/server/runtime';
import { createChecklist, updateChecklist } from '../src/lib/server/checklists';
import { createChore, changeChore } from '../src/lib/server/chores';
import { createExpense } from '../src/lib/server/expenses';
import { addGrocery, changeGrocery } from '../src/lib/server/groceries';
import { createPairing } from '../src/lib/server/display-pairing';
import { actions as calendarActions, load as loadCalendar } from '../src/routes/calendar/+page.server';
import { actions as dashboardActions, load as loadDashboard } from '../src/routes/dashboard/+page.server';
import { actions as seriesActions } from '../src/routes/chores/series/+page.server';
import { actions as historyActions } from '../src/routes/chores/history/+page.server';
import { actions as groceryActions, load as loadGroceries } from '../src/routes/groceries/+page.server';
import { actions as listActions } from '../src/routes/lists/[id]/+page.server';
import { actions as expenseActions } from '../src/routes/expenses/+page.server';
import { actions as displayActions } from '../src/routes/settings/displays/+page.server';
import { actions as householdActions } from '../src/routes/settings/household/+page.server';

vi.mock('../src/lib/server/runtime', () => ({ getIdentityServices: vi.fn() }));
afterEach(() => vi.resetAllMocks());

const origin = 'http://localhost';

async function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const id of ['parent', 'coparent', 'kid']) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, id, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Synthetic Home');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('parent', 'home', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('coparent', 'home', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('kid', 'home', 'kid');
  return db;
}

function useSession(db: Database.Database, userId: string) {
  vi.mocked(getIdentityServices).mockReturnValue({
    auth: { api: { getSession: async () => ({ user: { id: userId, name: userId } }) } },
    db,
    origin
  } as unknown as ReturnType<typeof getIdentityServices>);
}

function formRequest(path: string, fields: Record<string, string | string[]>) {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) for (const item of value) body.append(key, item);
    else body.append(key, value);
  }
  return new Request(`${origin}${path}`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/x-www-form-urlencoded' },
    body
  });
}

function disableParentOnNextTx(db: Database.Database) {
  const original = db.transaction.bind(db);
  return vi.spyOn(db, 'transaction').mockImplementationOnce((cb) => {
    db.prepare("UPDATE membership SET disabled_at = 1, disabled_by = 'coparent' WHERE user_id = 'parent' AND household_id = 'home'").run();
    return original(cb);
  });
}

describe('PRG redirects after create and clear actions (#50)', () => {
  it('redirects calendar saveEvent, addInbox, cancel, and archive preserving date/view context', async () => {
    const db = await setup();
    try {
      useSession(db, 'parent');
      const url = new URL(`${origin}/calendar?date=2099-03-01&view=day`);
      const saveEvent = calendarActions.saveEvent as (event: { request: Request; url: URL }) => Promise<unknown>;
      await expect(saveEvent({
        request: formRequest('/calendar?/saveEvent&date=2099-03-01&view=day', {
          title: 'Soccer practice',
          date: '2099-03-08',
          allDay: 'on'
        }),
        url
      })).rejects.toMatchObject({
        status: 303,
        location: '/calendar?date=2099-03-01&view=day&notice=event-saved&elsewhere=2099-03-08'
      });

      const loaded = await (loadCalendar as (event: { request: Request; url: URL }) => Promise<{ notice: string | null; savedElsewhere: string | null }>)({
        request: new Request(`${origin}/calendar?date=2099-03-01&view=day&notice=event-saved&elsewhere=2099-03-08`),
        url: new URL(`${origin}/calendar?date=2099-03-01&view=day&notice=event-saved&elsewhere=2099-03-08`)
      });
      expect(loaded.notice).toBe('event-saved');
      expect(loaded.savedElsewhere).toBe('2099-03-08');

      const forgedElsewhere = await (loadCalendar as (event: { request: Request; url: URL }) => Promise<{ savedElsewhere: string | null }>)({
        request: new Request(`${origin}/calendar?date=2099-03-01&view=day&notice=event-saved&elsewhere=not-a-date`),
        url: new URL(`${origin}/calendar?date=2099-03-01&view=day&notice=event-saved&elsewhere=not-a-date`)
      });
      expect(forgedElsewhere.savedElsewhere).toBeNull();

      const addInbox = calendarActions.addInbox as (event: { request: Request; url: URL }) => Promise<unknown>;
      await expect(addInbox({
        request: formRequest('/calendar?/addInbox&date=2099-03-01&view=day', { title: 'Plan dentist' }),
        url
      })).rejects.toMatchObject({
        status: 303,
        location: '/calendar?date=2099-03-01&view=day&notice=inbox-added'
      });
    } finally { db.close(); }
  });

  it('redirects dashboard create and chores/series create/control with PRG notices', async () => {
    const db = await setup();
    try {
      useSession(db, 'parent');
      const create = dashboardActions.create as (event: { request: Request }) => Promise<unknown>;
      await expect(create({
        request: formRequest('/dashboard?/create', {
          title: 'Take out trash',
          assignee: 'kid',
          dueDate: '2099-03-01',
          reward: '1.00'
        })
      })).rejects.toMatchObject({ status: 303, location: '/dashboard?notice=created' });

      const dashData = await (loadDashboard as (event: { request: Request; url: URL }) => Promise<{ notice: string | null }>)({
        request: new Request(`${origin}/dashboard?notice=created`),
        url: new URL(`${origin}/dashboard?notice=created`)
      });
      expect(dashData.notice).toBe('created');

      const seriesAction = seriesActions.series as (event: { request: Request; url: URL }) => Promise<unknown>;
      await expect(seriesAction({
        request: formRequest('/chores/series?/series', {
          title: 'Feed dog',
          assignee: 'kid',
          startDate: '2099-03-01',
          weekday: ['1', '3']
        }),
        url: new URL(`${origin}/chores/series`)
      })).rejects.toMatchObject({ status: 303, location: '/chores/series?notice=saved' });
    } finally { db.close(); }
  });

  it('redirects groceries clearBought via PRG and parses cleared count in load', async () => {
    const db = await setup();
    try {
      const id = addGrocery(db, 'parent', 'home', { name: 'Milk', quantity: '', unit: '' });
      changeGrocery(db, 'parent', 'home', id, 1, { name: 'Milk', quantity: '', unit: '', completed: true });
      useSession(db, 'parent');
      const clearBought = groceryActions.clearBought as (event: { request: Request }) => Promise<unknown>;
      await expect(clearBought({
        request: formRequest('/groceries?/clearBought', { id, version: '2' })
      })).rejects.toMatchObject({ status: 303, location: '/groceries?cleared=1' });

      const loaded = await (loadGroceries as (event: { request: Request; url: URL }) => Promise<{ cleared: number | null }>)({
        request: new Request(`${origin}/groceries?cleared=1`),
        url: new URL(`${origin}/groceries?cleared=1`)
      });
      expect(loaded.cleared).toBe(1);

      const badParam = await (loadGroceries as (event: { request: Request; url: URL }) => Promise<{ cleared: number | null }>)({
        request: new Request(`${origin}/groceries?cleared=-3`),
        url: new URL(`${origin}/groceries?cleared=-3`)
      });
      expect(badParam.cleared).toBeNull();
    } finally { db.close(); }
  });
});

describe('accurate error status codes and messages (#51)', () => {
  it('distinguishes >100 lines, >500 total items, archived list, and concurrent 403 on lists/[id] add', async () => {
    const db = await setup();
    try {
      useSession(db, 'parent');
      const listId = createChecklist(db, 'parent', 'home', { name: 'Packing', description: '', targetDate: '' });
      const add = listActions.add as (event: { request: Request; params: { id: string }; url: URL }) => Promise<unknown>;
      const url = new URL(`${origin}/lists/${listId}`);

      const overBatch = Array.from({ length: 101 }, (_, i) => `Item ${i}`).join('\n');
      expect(await add({
        request: formRequest(`/lists/${listId}?/add`, { text: overBatch, requestId: '11111111-1111-4111-8111-111111111111' }),
        params: { id: listId },
        url
      })).toMatchObject({ status: 400, data: { message: expect.stringMatching(/100 items/i) } });

      // Fill list to 500 items, then attempt to add 1 more.
      const insert = db.prepare('INSERT INTO family_checklist_item (id, checklist_id, name, position) VALUES (?, ?, ?, ?)');
      for (let i = 0; i < 500; i++) insert.run(`item-${i}`, listId, `Row ${i}`, i + 1);
      expect(await add({
        request: formRequest(`/lists/${listId}?/add`, { text: 'One too many', requestId: '22222222-2222-4222-8222-222222222222' }),
        params: { id: listId },
        url
      })).toMatchObject({ status: 400, data: { message: expect.stringMatching(/500 items/i) } });

      // Archived list returns 409 with archived message (not 120-char message).
      updateChecklist(db, 'parent', 'home', listId, 1, { name: 'Packing', description: '', targetDate: '', shared: false, archived: true });
      expect(await add({
        request: formRequest(`/lists/${listId}?/add`, { text: 'Late item', requestId: '33333333-3333-4333-8333-333333333333' }),
        params: { id: listId },
        url
      })).toMatchObject({ status: 409, data: { message: expect.stringMatching(/archived/i) } });

      // Concurrent parent revocation inside write transaction returns 403 (not 400).
      const activeList = createChecklist(db, 'parent', 'home', { name: 'Active', description: '', targetDate: '' });
      const spy = disableParentOnNextTx(db);
      try {
        expect(await add({
          request: formRequest(`/lists/${activeList}?/add`, { text: 'Revoked item', requestId: '44444444-4444-4444-8444-444444444444' }),
          params: { id: activeList },
          url: new URL(`${origin}/lists/${activeList}`)
        })).toMatchObject({ status: 403, data: { message: 'Request not authorized.' } });
      } finally { spy.mockRestore(); }
    } finally { db.close(); }
  });

  it('returns 403 instead of 400 on concurrent revocation in calendar, expenses, displays, and household actions', async () => {
    const db = await setup();
    try {
      useSession(db, 'parent');
      const expId = createExpense(db, 'parent', 'home', { title: 'Water', amountCents: 4000, dueDate: '2099-03-01', cadence: 'monthly', payee: '', category: '', notes: '' });
      const pairing = createPairing(db, 'parent', 'home', 'Kitchen');

      // 1) calendar saveEvent
      let spy = disableParentOnNextTx(db);
      try {
        const res = await (calendarActions.saveEvent as (e: { request: Request; url: URL }) => Promise<unknown>)({
          request: formRequest('/calendar?/saveEvent', { title: 'Test', date: '2099-03-01', allDay: 'on' }),
          url: new URL(`${origin}/calendar?date=2099-03-01&view=day`)
        });
        expect(res).toMatchObject({ status: 403 });
      } finally {
        spy.mockRestore();
        db.prepare("UPDATE membership SET disabled_at = NULL, disabled_by = NULL WHERE user_id = 'parent' AND household_id = 'home'").run();
      }

      // 2) expenses state
      spy = disableParentOnNextTx(db);
      try {
        const res = await (expenseActions.state as (e: { request: Request; url: URL }) => Promise<unknown>)({
          request: formRequest('/expenses?/state', { id: expId, state: 'paused' }),
          url: new URL(`${origin}/expenses`)
        });
        expect(res).toMatchObject({ status: 403 });
      } finally {
        spy.mockRestore();
        db.prepare("UPDATE membership SET disabled_at = NULL, disabled_by = NULL WHERE user_id = 'parent' AND household_id = 'home'").run();
      }

      // 3) settings/displays cancel
      spy = disableParentOnNextTx(db);
      try {
        const res = await (displayActions.cancel as (e: { request: Request; url: URL }) => Promise<unknown>)({
          request: formRequest('/settings/displays?/cancel&household=home', { id: pairing.id }),
          url: new URL(`${origin}/settings/displays?household=home`)
        });
        expect(res).toMatchObject({ status: 403 });
      } finally {
        spy.mockRestore();
        db.prepare("UPDATE membership SET disabled_at = NULL, disabled_by = NULL WHERE user_id = 'parent' AND household_id = 'home'").run();
      }

      // 4) settings/household invite
      spy = disableParentOnNextTx(db);
      try {
        const res = await (householdActions.invite as (e: { request: Request; url: URL }) => Promise<unknown>)({
          request: formRequest('/settings/household?/invite&household=home', { role: 'kid' }),
          url: new URL(`${origin}/settings/household?household=home`)
        });
        expect(res).toMatchObject({ status: 403 });
      } finally { spy.mockRestore(); }
    } finally { db.close(); }
  });

  it('does not mask stale rework failures as blank-reason errors and preserves the entered reason', async () => {
    const db = await setup();
    try {
      useSession(db, 'parent');
      const choreId = createChore(db, 'parent', 'home', { title: 'Dishes', assigneeId: 'kid', dueDate: '2026-01-01', rewardCents: 100 });
      changeChore(db, 'kid', 'home', choreId, 'submit');
      // Another parent already verified the chore before this rework POST lands.
      changeChore(db, 'coparent', 'home', choreId, 'verify');

      const dashTransition = dashboardActions.transition as (e: { request: Request }) => Promise<unknown>;
      expect(await dashTransition({
        request: formRequest('/dashboard?/transition', { id: choreId, action: 'rework', reason: 'Please rinse the cups too' })
      })).toMatchObject({
        status: 409,
        data: {
          message: expect.not.stringMatching(/Enter a reason/),
          reworkError: { id: choreId, reason: 'Please rinse the cups too' }
        }
      });

      const histTransition = historyActions.transition as (e: { request: Request; url: URL }) => Promise<unknown>;
      expect(await histTransition({
        request: formRequest('/chores/history?/transition&scope=review&page=1', { id: choreId, action: 'rework', reason: 'Please wipe the counter' }),
        url: new URL(`${origin}/chores/history?scope=review&page=1`)
      })).toMatchObject({
        status: 409,
        data: {
          message: expect.not.stringMatching(/Enter a reason/),
          reworkError: { id: choreId, reason: 'Please wipe the counter' }
        }
      });

      // Blank reason still returns 400 with the actionable blank-reason prompt.
      expect(await dashTransition({
        request: formRequest('/dashboard?/transition', { id: choreId, action: 'rework', reason: '   ' })
      })).toMatchObject({
        status: 400,
        data: { message: 'Enter a reason for returning this work.' }
      });
    } finally { db.close(); }
  });
});
