import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getIdentityServices } from '../../../lib/server/runtime';
import { SessionManagementError, listAccountSessions, revokeAccountSession, revokeOtherAccountSessions } from '../../../lib/server/sessions';

function services() {
  try { return getIdentityServices(); } catch { error(503, 'Identity service unavailable'); }
}
const failure = (cause: unknown) => {
  if (cause instanceof SessionManagementError && cause.code === 'signed-out') redirect(303, '/sign-in');
  if (cause instanceof SessionManagementError && cause.code === 'reauthenticate') return fail(403, { message: 'For your security, sign in again before managing sessions.' });
  return fail(400, { message: 'That could not be completed. Reload and try again.' });
};

export const load: PageServerLoad = async ({ request }) => {
  const { auth, db } = services();
  try {
    const sessions = await listAccountSessions(auth, request.headers);
    const current = await auth.api.getSession({ headers: request.headers });
    const row = current
      ? db.prepare('SELECT s.timezone FROM active_membership m LEFT JOIN household_settings s ON s.household_id = m.household_id WHERE m.user_id = ? ORDER BY m.household_id LIMIT 1').get(current.user.id) as { timezone: string | null } | undefined
      : undefined;
    const zone = row?.timezone ?? 'America/Chicago';
    const format = new Intl.DateTimeFormat('en-US', { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' });
    return {
      sessions: sessions.map(item => ({
        ...item,
        createdAtLabel: format.format(new Date(item.createdAt)),
        expiresAtLabel: format.format(new Date(item.expiresAt))
      })),
      reauthenticate: false
    };
  }
  catch (cause) {
    if (cause instanceof SessionManagementError && cause.code === 'signed-out') redirect(303, '/sign-in');
    if (cause instanceof SessionManagementError && cause.code === 'reauthenticate') return { sessions: [], reauthenticate: true };
    error(503, 'Session list is temporarily unavailable.');
  }
};

export const actions = {
  revoke: async ({ request }) => {
    const { auth, origin } = services();
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    try {
      const { revoked } = await revokeAccountSession(auth, request.headers, String(form.get('id') ?? ''));
      return { ok: true, message: revoked ? 'That device was signed out.' : 'That session is already gone.' };
    } catch (error) { return failure(error); }
  },
  revokeOthers: async ({ request }) => {
    const { auth, origin } = services();
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    try { await revokeOtherAccountSessions(auth, request.headers); }
    catch (error) { return failure(error); }
    return { ok: true, message: 'All other devices were signed out.' };
  }
} satisfies Actions;
