import { afterEach, describe, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { getIdentityServices } from '../src/lib/server/runtime';
import { load as loadLayout } from '../src/routes/+layout.server';
import { actions as settingsActions, load as loadSettings } from '../src/routes/settings/+page.server';

vi.mock('../src/lib/server/runtime', () => ({ getIdentityServices: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
});

const origin = 'http://localhost';

async function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const [id, name] of [['parent', 'Parent One'], ['kid', 'Kid One'], ['disabled', 'Disabled User']] as const) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, name, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Fleck Home');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('parent', 'home', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('kid', 'home', 'kid');
  db.prepare('INSERT INTO membership (user_id, household_id, role, disabled_at, disabled_by) VALUES (?, ?, ?, ?, ?)').run('disabled', 'home', 'parent', Date.now(), 'parent');
  db.prepare('INSERT INTO household_settings (household_id, timezone) VALUES (?, ?)').run('home', 'America/Chicago');
  return db;
}

function useSession(db: Database.Database, user: { id: string; name: string } | null) {
  vi.mocked(getIdentityServices).mockReturnValue({
    auth: {
      api: {
        getSession: async () => user ? {
          user,
          session: { id: 'sess-1', token: 'tok-1', createdAt: new Date(), expiresAt: new Date(Date.now() + 86_400_000) }
        } : null
      }
    },
    db,
    origin
  } as unknown as ReturnType<typeof getIdentityServices>);
}

function formRequest(path: string, fields: Record<string, string>, requestOrigin = origin) {
  return new Request(`${origin}${path}`, {
    method: 'POST',
    headers: { origin: requestOrigin, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields)
  });
}

describe('AppShell layout loader and unified Settings hub (#171)', () => {
  it('returns shell metadata only for active household members in root layout load', async () => {
    const db = await setup();
    try {
      useSession(db, null);
      expect(await (loadLayout as (e: { request: Request }) => Promise<unknown>)({ request: new Request(`${origin}/dashboard`) }))
        .toEqual({ shell: null });

      useSession(db, { id: 'disabled', name: 'Disabled User' });
      expect(await (loadLayout as (e: { request: Request }) => Promise<unknown>)({ request: new Request(`${origin}/dashboard`) }))
        .toEqual({ shell: null });

      useSession(db, { id: 'parent', name: 'Parent One' });
      expect(await (loadLayout as (e: { request: Request }) => Promise<unknown>)({ request: new Request(`${origin}/dashboard`) }))
        .toEqual({ shell: { role: 'parent', name: 'Parent One', householdId: 'home', attentionCount: 0 } });

      useSession(db, { id: 'kid', name: 'Kid One' });
      expect(await (loadLayout as (e: { request: Request }) => Promise<unknown>)({ request: new Request(`${origin}/dashboard`) }))
        .toEqual({ shell: { role: 'kid', name: 'Kid One', householdId: 'home', attentionCount: 0 } });
    } finally { db.close(); }
  });

  it('redirects anonymous callers and rejects disabled users on /settings', async () => {
    const db = await setup();
    try {
      useSession(db, null);
      await expect((loadSettings as (e: { request: Request }) => Promise<unknown>)({ request: new Request(`${origin}/settings`) }))
        .rejects.toMatchObject({ status: 303, location: '/sign-in' });

      useSession(db, { id: 'disabled', name: 'Disabled User' });
      await expect((loadSettings as (e: { request: Request }) => Promise<unknown>)({ request: new Request(`${origin}/settings`) }))
        .rejects.toMatchObject({ status: 403 });
    } finally { db.close(); }
  });

  it('loads parent household settings and rejects kid mutations on /settings', async () => {
    const db = await setup();
    try {
      useSession(db, { id: 'kid', name: 'Kid One' });
      const kidData = await (loadSettings as (e: { request: Request }) => Promise<{ role: string; payday: unknown; timezone: string }>)({
        request: new Request(`${origin}/settings`)
      });
      expect(kidData.role).toBe('kid');
      expect(kidData.payday).toBeNull();

      const kidTz = await (settingsActions.timezone as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/settings?/timezone', { timezone: 'America/New_York' })
      });
      expect(kidTz).toMatchObject({ status: 403 });

      const kidPayday = await (settingsActions.payday as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/settings?/payday', { anchor: '2026-12-04', cadence: '14' })
      });
      expect(kidPayday).toMatchObject({ status: 403 });
    } finally { db.close(); }
  });

  it('allows parents to update timezone and payday with validation recovery and origin checks', async () => {
    const db = await setup();
    try {
      useSession(db, { id: 'parent', name: 'Parent One' });

      const crossOrigin = await (settingsActions.timezone as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/settings?/timezone', { timezone: 'America/New_York' }, 'https://evil.example')
      });
      expect(crossOrigin).toMatchObject({ status: 403 });

      const badTz = await (settingsActions.timezone as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/settings?/timezone', { timezone: 'Mars/Olympus' })
      });
      expect(badTz).toMatchObject({ status: 400, data: { timezoneError: 'Mars/Olympus' } });

      const okTz = await (settingsActions.timezone as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/settings?/timezone', { timezone: 'America/New_York' })
      });
      expect(okTz).toMatchObject({ ok: true });

      const badPayday = await (settingsActions.payday as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/settings?/payday', { anchor: 'not-a-date', cadence: '14' })
      });
      expect(badPayday).toMatchObject({ status: 400, data: { paydayError: { anchor: 'not-a-date', cadence: '14' } } });

      const okPayday = await (settingsActions.payday as (e: { request: Request }) => Promise<unknown>)({
        request: formRequest('/settings?/payday', { anchor: '2099-01-01', cadence: '14' })
      });
      expect(okPayday).toMatchObject({ ok: true });

      const parentData = await (loadSettings as (e: { request: Request }) => Promise<{ role: string; timezone: string; payday: { anchor: string; cadence: number; next: string } | null }>)({
        request: new Request(`${origin}/settings`)
      });
      expect(parentData.role).toBe('parent');
      expect(parentData.timezone).toBe('America/New_York');
      expect(parentData.payday).toMatchObject({ anchor: '2099-01-01', cadence: 14, next: '2099-01-01' });
    } finally { db.close(); }
  });
});
