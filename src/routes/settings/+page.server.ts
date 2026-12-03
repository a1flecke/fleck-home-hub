import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requestAccess } from '../../lib/server/request-access';
import { localDate } from '../../lib/chores/recurrence';
import { setHouseholdTimezone } from '../../lib/server/recurring';
import { setPayday } from '../../lib/server/payouts';
import { nextPayday } from '../../lib/earnings/payday';

async function member(request: Request) {
  const access = await requestAccess(request);
  if (access.status === 'unavailable') error(503, 'Identity service unavailable');
  if (access.status === 'anonymous') redirect(303, '/sign-in');
  if (access.status === 'forbidden') error(403, 'No household access');
  return access;
}

export const load: PageServerLoad = async ({ request }) => {
  const { db, householdId, role, name } = await member(request);
  const household = db.prepare('SELECT name FROM household WHERE id = ?').get(householdId) as { name: string } | undefined;
  const settings = db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(householdId) as { timezone: string } | undefined;
  const timezone = settings?.timezone ?? 'America/Chicago';
  const today = localDate(new Date(), timezone);
  const schedule = role === 'parent'
    ? (db.prepare('SELECT anchor_date AS anchor, cadence_days AS cadence FROM payday_schedule WHERE household_id = ?').get(householdId) as { anchor: string; cadence: number } | undefined)
    : undefined;
  const payday = schedule ? { ...schedule, next: nextPayday(today, schedule.anchor, schedule.cadence) } : null;
  return {
    role,
    name,
    householdId,
    householdName: household?.name ?? 'Your household',
    timezone,
    today,
    payday
  };
};

export const actions: Actions = {
  payday: async ({ request }) => {
    const { db, userId, householdId, origin } = await member(request);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const anchor = String(form.get('anchor') ?? '');
    const cadence = String(form.get('cadence') ?? '');
    try {
      setPayday(db, userId, householdId, anchor, Number(cadence));
    } catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') {
        return fail(403, { message: 'Request not authorized.', paydayError: { anchor, cadence } });
      }
      return fail(400, { message: 'Unable to save payday schedule.', paydayError: { anchor, cadence } });
    }
    return { ok: true, message: 'Payday schedule saved.' };
  },
  timezone: async ({ request }) => {
    const { db, userId, householdId, origin } = await member(request);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const timezone = String(form.get('timezone') ?? '').trim();
    try {
      setHouseholdTimezone(db, userId, householdId, timezone);
    } catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') {
        return fail(403, { message: 'Request not authorized.', timezoneError: timezone });
      }
      return fail(400, { message: 'Enter a valid household time zone.', timezoneError: timezone });
    }
    return { ok: true, message: 'Household time zone saved.' };
  }
};
