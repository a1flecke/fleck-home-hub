import { afterEach, describe, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { getIdentityServices } from '../src/lib/server/runtime';
import { createChecklist, addChecklistItems, setItemCompletion } from '../src/lib/server/checklists';
import { createInvitation } from '../src/lib/server/invitations';
import { createMeal } from '../src/lib/server/meals';
import { addUnscheduled, createEvent } from '../src/lib/server/calendar';
import { setDisplayVisibility } from '../src/lib/server/display';
import { resolveDisplayView } from '../src/lib/server/display-view';
import { handleChildForm } from '../src/lib/server/child-forms';
import { load as loadList } from '../src/routes/lists/[id]/+page.server';
import { load as loadHousehold } from '../src/routes/settings/household/+page.server';
import { load as loadSessions } from '../src/routes/settings/sessions/+page.server';
import { actions as shopActions } from '../src/routes/meals/shop/+page.server';
import { actions as shareActions } from '../src/routes/meals/share/+page.server';
import { actions as againActions } from '../src/routes/meals/again/+page.server';
import { load as loadMeals } from '../src/routes/meals/+page.server';
import { actions as expenseActions } from '../src/routes/expenses/+page.server';
import { actions as calendarActions } from '../src/routes/calendar/+page.server';
import { actions as dashboardActions } from '../src/routes/dashboard/+page.server';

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
  for (const id of ['parent', 'disabled-kid']) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, id, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?), (?, ?)').run('home', 'Home One', 'home-two', 'Home Two');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('parent', 'home', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('parent', 'home-two', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role, disabled_at, disabled_by) VALUES (?, ?, ?, ?, ?)').run('disabled-kid', 'home', 'kid', Date.UTC(2026, 10, 15, 3, 0, 0), 'parent');
  db.prepare('INSERT INTO household_settings (household_id, timezone) VALUES (?, ?)').run('home', 'Pacific/Honolulu');
  return db;
}

function useSession(db: Database.Database, userId = 'parent') {
  const now = Date.UTC(2026, 10, 15, 3, 0, 0);
  vi.mocked(getIdentityServices).mockReturnValue({
    auth: {
      api: {
        getSession: async () => ({
          user: { id: userId, name: userId },
          session: { id: 'sess-1', token: 'tok-1', createdAt: new Date(now), expiresAt: new Date(now + 86_400_000) }
        }),
        listSessions: async () => ([
          { id: 'sess-1', token: 'tok-1', createdAt: new Date(now), expiresAt: new Date(now + 86_400_000), userAgent: 'Synthetic' }
        ])
      }
    },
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

describe('timezone and locale formatting (#52)', () => {
  it('formats checklist item completion timestamps in the household timezone instead of raw UTC', async () => {
    const db = await setup();
    try {
      useSession(db);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-15T03:30:00.000Z')); // 2026-11-14 5:30 PM in Pacific/Honolulu
      const listId = createChecklist(db, 'parent', 'home', { name: 'Trip', description: '', targetDate: '' });
      addChecklistItems(db, 'parent', 'home', listId, 'Sunscreen');
      const itemId = (db.prepare('SELECT id FROM family_checklist_item WHERE checklist_id = ?').get(listId) as { id: string }).id;
      setItemCompletion(db, 'parent', 'home', listId, itemId, 1, true);

      const data = await (loadList as (e: { request: Request; params: { id: string }; url: URL }) => Promise<{ list: { items: Array<{ completedAtLabel?: string | null }> } }>)({
        request: new Request(`${origin}/lists/${listId}`),
        params: { id: listId },
        url: new URL(`${origin}/lists/${listId}`)
      });
      expect(data.list.items[0].completedAtLabel).toContain('Nov 14, 2026');
      expect(data.list.items[0].completedAtLabel).not.toContain('UTC');
    } finally { db.close(); }
  });

  it('pre-formats household and session timestamps server-side in household timezone', async () => {
    const db = await setup();
    try {
      useSession(db);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-15T03:00:00.000Z')); // Nov 14 in Pacific/Honolulu
      createInvitation(db, 'parent', 'home', 'kid');

      const hh = await (loadHousehold as (e: { request: Request; url: URL }) => Promise<{ members: Array<{ id: string; disabledAtLabel?: string | null }>; invitations: Array<{ expiresAtLabel?: string }> }>)({
        request: new Request(`${origin}/settings/household?household=home`),
        url: new URL(`${origin}/settings/household?household=home`)
      });
      expect(hh.members.find(m => m.id === 'disabled-kid')?.disabledAtLabel).toBe('Nov 14, 2026');
      expect(hh.invitations[0].expiresAtLabel).toBe('Nov 21, 2026');

      const sess = await (loadSessions as (e: { request: Request }) => Promise<{ sessions: Array<{ createdAtLabel?: string; expiresAtLabel?: string }> }>)({
        request: new Request(`${origin}/settings/sessions`)
      });
      expect(sess.sessions[0].createdAtLabel).toContain('Nov 14, 2026');
      expect(sess.sessions[0].expiresAtLabel).toContain('Nov 15, 2026');
    } finally { db.close(); }
  });

  it('uses household_settings.timezone as fallback week in meals/shop review and confirm actions', async () => {
    const db = await setup();
    try {
      useSession(db);
      vi.useFakeTimers({ toFake: ['Date'] });
      // Sunday Nov 8 08:30Z: America/Chicago is Sun Nov 8 (week 2026-11-08), Pacific/Honolulu is Sat Nov 7 (week 2026-11-01).
      vi.setSystemTime(new Date('2026-11-08T08:30:00.000Z'));
      createMeal(db, 'parent', 'home', { title: 'Poke bowls', date: '2026-11-07', ingredients: '2 cups rice', shared: false });

      const review = shopActions.review as unknown as (e: { request: Request }) => Promise<{ status?: number; data?: { weekStart?: string }; weekStart?: string }>;
      const result = await review({ request: formRequest('/meals/shop?/review', { week: '' }) });
      const weekStart = result.weekStart ?? result.data?.weekStart;
      expect(weekStart).toBe('2026-11-01');
    } finally { db.close(); }
  });
});

describe('copy and UX papercuts (#53)', () => {
  it('populates suggestedTitle on meals/share, preserves edits on meals/again edit, and drops redundant meals payload', async () => {
    const db = await setup();
    try {
      useSession(db);
      const share = shareActions.default as unknown as (e: { request: Request }) => Promise<{ recipeDraft?: { title: string; suggestedTitle?: string } }>;
      const fromUrl = await share({ request: formRequest('/meals/share', { url: 'https://emeals.com/recipes/lemon-herb-chicken' }) });
      expect(fromUrl.recipeDraft?.suggestedTitle).toBe(fromUrl.recipeDraft?.title);

      const fromSupplied = await share({ request: formRequest('/meals/share', { url: 'https://emeals.com/recipes/lemon-herb-chicken', title: 'Mom’s Chicken' }) });
      expect(fromSupplied.recipeDraft?.title).toBe('Mom’s Chicken');
      expect(fromSupplied.recipeDraft?.suggestedTitle).toBe('');

      const mealId = createMeal(db, 'parent', 'home', { title: 'Original Chili', date: '2026-11-07', ingredients: '1 can beans', shared: false });
      const edit = (againActions as unknown as Record<string, (e: { request: Request }) => Promise<{ copyDraft?: { title: string; ingredients: string; date: string } }>>).edit;
      expect(typeof edit).toBe('function');
      const edited = await edit({
        request: formRequest('/meals/again?/edit', {
          sourceId: mealId,
          title: 'Edited Chili',
          date: '2026-11-20',
          ingredients: '2 cans beans',
          submissionKey: '11111111-1111-4111-8111-111111111111'
        })
      });
      expect(edited.copyDraft).toMatchObject({ title: 'Edited Chili', date: '2026-11-20', ingredients: '2 cans beans' });

      const loaded = await (loadMeals as (e: { request: Request; url: URL }) => Promise<Record<string, unknown>>)({
        request: new Request(`${origin}/meals?date=2026-11-07`),
        url: new URL(`${origin}/meals?date=2026-11-07`)
      });
      expect('meals' in loaded).toBe(false);
    } finally { db.close(); }
  });

  it('accepts leading-decimal expenses, distinguishes inbox edit message, keeps payday/timezone drafts, flags signInAttempted, and honors display ?household=', async () => {
    const db = await setup();
    try {
      useSession(db);
      // 1) Leading-decimal expense amount (.50 -> 50 cents)
      const saveExpense = expenseActions.save as (e: { request: Request; url: URL }) => Promise<unknown>;
      await expect(saveExpense({
        request: formRequest('/expenses?/save', { title: 'Stamp', amount: '.50', dueDate: '2099-03-01', cadence: 'once' }),
        url: new URL(`${origin}/expenses`)
      })).rejects.toMatchObject({ status: 303 });
      expect(db.prepare("SELECT amount_cents FROM expense_version WHERE title = 'Stamp'").get()).toEqual({ amount_cents: 50 });

      // 2) Calendar inbox edit redirects to notice=inbox-saved ("Item saved.") instead of inbox-added ("Item added.")
      const inboxId = addUnscheduled(db, 'parent', 'home', { title: 'Call plumber', description: '', ownerId: 'parent' });
      const addInbox = calendarActions.addInbox as unknown as (e: { request: Request; url: URL }) => Promise<unknown>;
      await expect(addInbox({
        request: formRequest('/calendar?/addInbox', { id: inboxId, title: 'Call plumber soon', description: '', owner: 'parent' }),
        url: new URL(`${origin}/calendar`)
      })).rejects.toMatchObject({ status: 303, location: '/calendar?notice=inbox-saved' });

      // 3) Dashboard payday/timezone validation failures preserve entered values for disclosure recovery
      const payday = dashboardActions.payday as (e: { request: Request }) => Promise<{ status: number; data: { paydayError?: { anchor: string; cadence: string } } }>;
      expect(await payday({ request: formRequest('/dashboard?/payday', { anchor: 'bad-date', cadence: '14' }) }))
        .toMatchObject({ status: 400, data: { paydayError: { anchor: 'bad-date', cadence: '14' } } });
      const timezone = dashboardActions.timezone as (e: { request: Request }) => Promise<{ status: number; data: { timezoneError?: string } }>;
      expect(await timezone({ request: formRequest('/dashboard?/timezone', { timezone: 'Mars/Olympus' }) }))
        .toMatchObject({ status: 400, data: { timezoneError: 'Mars/Olympus' } });

      // 4) ChildProfiles signInAttempted flag when password entered with blank username (without leaking password)
      const childResult = await handleChildForm(formRequest('/settings/children?/add', {
        requestId: '11111111-1111-4111-8111-111111111111',
        name: 'Sam',
        username: '',
        password: 'synthetic-password-123',
        confirmation: 'synthetic-password-123'
      }), 'add', 'home') as { status: number; data: { signInAttempted?: boolean; password?: string } };
      expect(childResult.status).toBe(400);
      expect(childResult.data.signInAttempted).toBe(true);
      expect(childResult.data.password).toBeUndefined();

      // 5) resolveDisplayView honors ?household= for multi-household members and rejects unauthorized household
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-15T12:00:00.000Z'));
      const ev2 = createEvent(db, 'parent', 'home-two', { title: 'Second Home Event', date: '2026-11-15', allDay: true });
      setDisplayVisibility(db, 'parent', 'home-two', 'event', ev2, true);
      const services = vi.mocked(getIdentityServices)();
      const view = await resolveDisplayView(new Request(`${origin}/display?household=home-two`), { services, weather: async () => ({ status: 'unavailable' }) });
      expect(view.mode).toBe('member');
      if (view.mode !== 'member') throw new Error('expected member mode');
      expect(view.events.map(e => e.title)).toEqual(['Second Home Event']);
      await expect(resolveDisplayView(new Request(`${origin}/display?household=nonexistent`), { services, weather: async () => ({ status: 'unavailable' }) }))
        .rejects.toMatchObject({ status: 403 });
    } finally { db.close(); }
  });
});
