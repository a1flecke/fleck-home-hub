import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { localDate } from '../../lib/chores/recurrence';
import { requestAccess } from '../../lib/server/request-access';
import {
  dismissNotification,
  listNotifications,
  restoreDismissedNotifications,
  updateNotificationPreferences
} from '../../lib/server/notifications';

async function requireMember(request: Request) {
  const access = await requestAccess(request);
  if (access.status === 'unavailable') error(503, 'Identity service unavailable');
  if (access.status === 'anonymous') redirect(303, '/sign-in');
  if (access.status === 'forbidden') error(403, 'No household access');
  return access;
}

export const load: PageServerLoad = async ({ request, url }) => {
  const access = await requireMember(request);
  const settings = access.db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?')
    .get(access.householdId) as { timezone: string } | undefined;
  const timezone = settings?.timezone ?? 'America/Chicago';
  const today = localDate(new Date(), timezone);
  const summary = listNotifications(access.db, access.userId, access.householdId, today);
  return {
    role: access.role,
    today,
    timezone,
    ...summary,
    notice: url.searchParams.get('notice')
  };
};

export const actions = {
  dismiss: async ({ request }) => {
    const access = await requireMember(request);
    if (request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const key = String(form.get('key') ?? '');
    try {
      dismissNotification(access.db, access.userId, access.householdId, key);
    } catch {
      return fail(400, { message: 'Unable to dismiss reminder.' });
    }
    redirect(303, '/notifications?notice=dismissed');
  },
  restore: async ({ request }) => {
    const access = await requireMember(request);
    if (request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    restoreDismissedNotifications(access.db, access.userId, access.householdId);
    redirect(303, '/notifications?notice=restored');
  },
  preferences: async ({ request }) => {
    const access = await requireMember(request);
    if (request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const billsLeadDays = Number(form.get('billsLeadDays') ?? 7);
    try {
      updateNotificationPreferences(access.db, access.userId, access.householdId, {
        choreReviews: access.role === 'parent' ? form.has('choreReviews') : false,
        billsDue: access.role === 'parent' ? form.has('billsDue') : false,
        billsLeadDays: access.role === 'parent' ? billsLeadDays : 7,
        payday: access.role === 'parent' ? form.has('payday') : false,
        eventsToday: form.has('eventsToday')
      });
    } catch (err) {
      return fail(400, { message: err instanceof Error ? err.message : 'Unable to save reminder preferences.' });
    }
    redirect(303, '/notifications?notice=preferences-saved');
  }
} satisfies Actions;
