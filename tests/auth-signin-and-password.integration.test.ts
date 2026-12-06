import { afterEach, describe, expect, it, vi } from 'vitest';
import Database from 'better-sqlite3';
import { createAuth, migrate, provisionIdentity } from '../src/lib/server/identity';
import { getIdentityServices } from '../src/lib/server/runtime';
import { actions as signInActions } from '../src/routes/sign-in/+page.server';
import { actions as settingsActions } from '../src/routes/settings/+page.server';

vi.mock('../src/lib/server/runtime', () => ({ getIdentityServices: vi.fn() }));

const origin = 'http://localhost:3000';
const secret = 'test-secret-for-auth-signin-and-password-0123456789';

function createCookies() {
  const jar = new Map<string, string>();
  return {
    jar,
    api: {
      set(name: string, value: string) { jar.set(name, value); },
      get(name: string) { return jar.get(name); }
    },
    cookieHeader() {
      return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
    }
  };
}

function formPost(path: string, fields: Record<string, string>, headers: Record<string, string> = {}) {
  return new Request(`${origin}${path}`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams(fields)
  });
}

async function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Home');
  await provisionIdentity(
    db,
    { secret, origin },
    { name: 'Parent One', email: 'parent@example.test', password: 'InitialPassword123!' },
    userId => {
      db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, 'home', 'parent')").run(userId);
    }
  );
  await provisionIdentity(
    db,
    { secret, origin },
    { name: 'Parent Two', email: 'parent2@example.test', password: 'SecondPassword123!' },
    userId => {
      db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, 'home', 'parent')").run(userId);
    }
  );
  await provisionIdentity(
    db,
    { secret, origin },
    { name: 'Kid One', email: 'kid@example.test', password: 'KidPassword123!' },
    userId => {
      db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, 'home', 'kid')").run(userId);
    }
  );
  const auth = createAuth(db, { secret, origin });
  vi.mocked(getIdentityServices).mockReturnValue({ db, auth, origin } as unknown as ReturnType<typeof getIdentityServices>);
  return { db, auth };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('native POST /sign-in and parent password change (#182)', () => {
  it('authenticates via native POST, rejects bad/disabled/cross-origin attempts, and changes password in /settings', async () => {
    const { db } = await setup();
    try {
      const cookies = createCookies();
      const setHeaders = vi.fn();

      // Cross-origin rejected
      const badOrigin = await (signInActions.default as (e: unknown) => Promise<unknown>)({
        request: formPost('/sign-in', { email: 'parent@example.test', password: 'InitialPassword123!' }, { origin: 'https://evil.example' }),
        cookies: cookies.api,
        setHeaders
      });
      expect(badOrigin).toMatchObject({ status: 403 });

      // Wrong password returns 401 and preserves email
      const wrong = await (signInActions.default as (e: unknown) => Promise<unknown>)({
        request: formPost('/sign-in', { email: 'parent@example.test', password: 'WrongPassword!' }),
        cookies: cookies.api,
        setHeaders
      });
      expect(wrong).toMatchObject({ status: 401, data: { email: 'parent@example.test' } });

      // Valid credentials redirect to /dashboard and set session cookie
      await expect(
        (signInActions.default as (e: unknown) => Promise<unknown>)({
          request: formPost('/sign-in', { email: 'parent@example.test', password: 'InitialPassword123!' }),
          cookies: cookies.api,
          setHeaders
        })
      ).rejects.toMatchObject({ status: 303, location: '/dashboard' });
      expect(cookies.jar.size).toBeGreaterThan(0);

      // Change password rejects mismatched confirmation
      const mismatch = await (settingsActions.changePassword as (e: unknown) => Promise<unknown>)({
        request: formPost('/settings?/changePassword', {
          currentPassword: 'InitialPassword123!',
          newPassword: 'UpdatedPassword456!',
          confirmPassword: 'DifferentPassword456!'
        }, { cookie: cookies.cookieHeader() }),
        cookies: cookies.api
      });
      expect(mismatch).toMatchObject({ status: 400 });

      // Change password rejects wrong current password
      const badCurrent = await (settingsActions.changePassword as (e: unknown) => Promise<unknown>)({
        request: formPost('/settings?/changePassword', {
          currentPassword: 'NotMyPassword!',
          newPassword: 'UpdatedPassword456!',
          confirmPassword: 'UpdatedPassword456!'
        }, { cookie: cookies.cookieHeader() }),
        cookies: cookies.api
      });
      expect(badCurrent).toMatchObject({ status: 400 });

      // Valid password change succeeds
      const changed = await (settingsActions.changePassword as (e: unknown) => Promise<unknown>)({
        request: formPost('/settings?/changePassword', {
          currentPassword: 'InitialPassword123!',
          newPassword: 'UpdatedPassword456!',
          confirmPassword: 'UpdatedPassword456!'
        }, { cookie: cookies.cookieHeader() }),
        cookies: cookies.api
      });
      expect(changed).toMatchObject({ ok: true });

      // Old password fails, new password succeeds
      const freshCookies = createCookies();
      const oldAttempt = await (signInActions.default as (e: unknown) => Promise<unknown>)({
        request: formPost('/sign-in', { email: 'parent@example.test', password: 'InitialPassword123!' }),
        cookies: freshCookies.api,
        setHeaders
      });
      expect(oldAttempt).toMatchObject({ status: 401 });

      await expect(
        (signInActions.default as (e: unknown) => Promise<unknown>)({
          request: formPost('/sign-in', { email: 'parent@example.test', password: 'UpdatedPassword456!' }),
          cookies: freshCookies.api,
          setHeaders
        })
      ).rejects.toMatchObject({ status: 303, location: '/dashboard' });

      // Kid cannot use parent changePassword action
      const kidCookies = createCookies();
      await expect(
        (signInActions.default as (e: unknown) => Promise<unknown>)({
          request: formPost('/sign-in', { email: 'kid@example.test', password: 'KidPassword123!' }),
          cookies: kidCookies.api,
          setHeaders
        })
      ).rejects.toMatchObject({ status: 303, location: '/dashboard' });

      const kidChange = await (settingsActions.changePassword as (e: unknown) => Promise<unknown>)({
        request: formPost('/settings?/changePassword', {
          currentPassword: 'KidPassword123!',
          newPassword: 'NewKidPassword456!',
          confirmPassword: 'NewKidPassword456!'
        }, { cookie: kidCookies.cookieHeader() }),
        cookies: kidCookies.api
      });
      expect(kidChange).toMatchObject({ status: 403 });

      // Disabled user cannot sign in via native POST
      const parent1 = db.prepare("SELECT id FROM user WHERE email = 'parent@example.test'").get() as { id: string };
      const parent2 = db.prepare("SELECT id FROM user WHERE email = 'parent2@example.test'").get() as { id: string };
      db.prepare("UPDATE membership SET disabled_at = '2026-04-01T00:00:00.000Z', disabled_by = ? WHERE user_id = ?").run(parent2.id, parent1.id);
      const disabledAttempt = await (signInActions.default as (e: unknown) => Promise<unknown>)({
        request: formPost('/sign-in', { email: 'parent@example.test', password: 'UpdatedPassword456!' }),
        cookies: createCookies().api,
        setHeaders
      });
      expect(disabledAttempt).toMatchObject({ status: 401 });
    } finally {
      db.close();
    }
  });
});
