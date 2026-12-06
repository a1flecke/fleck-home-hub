import { error, fail, redirect } from '@sveltejs/kit';
import { listCalendarPreparation } from '../../lib/server/checklists';
import type { Actions, PageServerLoad } from './$types';
import { getIdentityServices } from '../../lib/server/runtime';
import { localDate, occurrenceDates } from '../../lib/chores/recurrence';
import { parseCalendarDate } from '../../lib/calendar/dates';
import { parseView, viewHeading, viewRange } from '../../lib/calendar/navigation';
import { filterEventsByMember } from '../../lib/calendar/presentation';
import { isEventRecurrence, type EventRecurrence } from '../../lib/calendar/recurrence';
import { addUnscheduled, archiveUnscheduled, cancelEvent, cancelOccurrence, createEvent, findSavedEventElsewhere, listUnscheduled, scheduleUnscheduled, updateEvent, updateUnscheduled, type EventInput } from '../../lib/server/calendar';
import { setDisplayVisibility } from '../../lib/server/display';

type Services = ReturnType<typeof getIdentityServices>;

/**
 * Saving keeps the parent on the view they submitted from. When none of the saved event's
 * occurrences fall in that view, return its next date relative to the viewed range so the
 * confirmation can link there.
 */
function savedElsewhere(db: Services['db'], actor: string, household: string, url: URL, id: string): string | null {
  let range: { start: string; end: string } | null = null;
  try {
    range = viewRange(url.searchParams.get('date') ?? '', parseView(url.searchParams.get('view')));
  } catch { /* No valid view in the action URL: fall through to the event's own dates. */ }
  try { return findSavedEventElsewhere(db, actor, household, id, range); }
  catch { return null; }
}

async function principal(request: Request) {
  let services;
  try { services = getIdentityServices(); } catch { error(503, 'Identity service unavailable'); }
  const session = await services.auth.api.getSession({ headers: request.headers });
  if (!session) redirect(303, '/sign-in');
  const member = services.db.prepare('SELECT household_id AS householdId, role FROM active_membership WHERE user_id = ? ORDER BY household_id LIMIT 1').get(session.user.id) as { householdId: string; role: 'parent' | 'kid' } | undefined;
  if (!member) error(403, 'No household access');
  return { ...services, actor: session.user.id, ...member };
}

function parseEvent(form: FormData): EventInput {
  const date = String(form.get('date') ?? '');
  const rawRecurrence = String(form.get('recurrence') ?? '').trim();
  const rawWeekdays = form.getAll('weekday').map(Number);
  let recurrence: EventRecurrence = 'none';
  if (rawRecurrence && isEventRecurrence(rawRecurrence)) {
    recurrence = rawRecurrence;
  } else if (!rawRecurrence && rawWeekdays.length) {
    recurrence = 'weekly';
  }
  if (recurrence === 'none' && rawWeekdays.length) {
    recurrence = 'weekly';
  }

  let weekdays = rawWeekdays;
  let endDate = String(form.get('endDate') ?? '');
  let spanEndDate = String(form.get('spanEndDate') ?? '');

  if (recurrence === 'monthly' || recurrence === 'yearly') {
    weekdays = [];
    spanEndDate = '';
  } else if (recurrence === 'weekly' || recurrence === 'biweekly') {
    spanEndDate = '';
    if (!weekdays.length) {
      try { weekdays = [new Date(parseCalendarDate(date)).getUTCDay()]; } catch { /* validate handles invalid date */ }
    }
  } else {
    weekdays = [];
    endDate = '';
  }

  return {
    title: String(form.get('title') ?? ''),
    date,
    endDate,
    spanEndDate,
    startTime: String(form.get('startTime') ?? ''),
    endTime: String(form.get('endTime') ?? ''),
    allDay: form.has('allDay'),
    recurrence,
    weekdays,
    participants: form.getAll('participant').map(String),
    description: String(form.get('description') ?? ''),
    location: String(form.get('location') ?? '')
  };
}

function readImportSummary(url: URL): { added: number; skipped: number } | null {
  const rawAdded = url.searchParams.get('added');
  if (rawAdded === null) return null;
  const added = Number(rawAdded);
  const skipped = Number(url.searchParams.get('skipped') ?? '0');
  if (!Number.isInteger(added) || added < 0 || added > 100 || !Number.isInteger(skipped) || skipped < 0 || skipped > 100) return null;
  return { added, skipped };
}

function readElsewhere(url: URL): string | null {
  const raw = url.searchParams.get('elsewhere');
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  try { occurrenceDates(raw, raw, [0]); return raw; } catch { return null; }
}

function calendarRedirect(url: URL, notice: string, elsewhere?: string | null): string {
  const params = new URLSearchParams();
  const date = url.searchParams.get('date');
  if (date) params.set('date', date);
  const view = url.searchParams.get('view');
  if (view) params.set('view', view);
  const member = url.searchParams.get('member');
  if (member) params.set('member', member);
  params.set('notice', notice);
  if (elsewhere) params.set('elsewhere', elsewhere);
  return `/calendar?${params.toString()}`;
}

export const load: PageServerLoad = async ({ request, url }) => {
  const { db, actor, householdId, role } = await principal(request);
  const settings = db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(householdId) as { timezone: string } | undefined;
  const timezone = settings?.timezone ?? 'America/Chicago';
  const today = localDate(new Date(), timezone);
  const date = url.searchParams.get('date') || today;
  try { occurrenceDates(date, date, [0]); } catch { error(400, 'Invalid calendar date'); }
  const view = parseView(url.searchParams.get('view'));
  const { start, end } = viewRange(date, view);
  const members = db.prepare('SELECT u.id, u.name FROM active_membership m JOIN user u ON u.id = m.user_id WHERE m.household_id = ? ORDER BY u.name').all(householdId) as { id: string; name: string }[];
  const rawMember = url.searchParams.get('member')?.trim() || '';
  const selectedMember = members.some(member => member.id === rawMember) ? rawMember : null;
  const sharedEvents = new Set(
    role === 'parent'
      ? (db.prepare('SELECT event_id FROM display_event WHERE household_id = ?').all(householdId) as { event_id: string }[]).map(row => row.event_id)
      : []
  );
  const allEvents = listCalendarPreparation(db, actor, householdId, start, end).map(event => ({
    ...event,
    shared: sharedEvents.has(event.id)
  }));
  const events = filterEventsByMember(allEvents, selectedMember);
  return { date, view, start, end, heading: viewHeading(date, view), today, timezone, role, events, members, selectedMember, inbox: listUnscheduled(db, actor, householdId), importSummary: readImportSummary(url), notice: url.searchParams.get('notice'), savedElsewhere: readElsewhere(url) };
};

export const actions = {
  saveEvent: async ({ request, url }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), input = parseEvent(form), id = String(form.get('id') ?? ''), inbox = String(form.get('inbox') ?? ''), shared = form.get('shared') === 'yes', hasSharedField = form.has('sharedField') || form.has('shared');
    let saved: string;
    try {
      if (id) { updateEvent(db, actor, householdId, id, input); saved = id; }
      else if (inbox) saved = scheduleUnscheduled(db, actor, householdId, inbox, input);
      else saved = createEvent(db, actor, householdId, input);
      if (shared || (id && hasSharedField)) setDisplayVisibility(db, actor, householdId, 'event', saved, shared);
    } catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.', eventError: { id, inbox, input: { ...input, shared } } });
      return fail(400, { message: 'Unable to save event. Check the date, times and details and try again.', eventError: { id, inbox, input: { ...input, shared } } });
    }
    redirect(303, calendarRedirect(url, 'event-saved', savedElsewhere(db, actor, householdId, url, saved)));
  },
  cancel: async ({ request, url }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    try { if (form.get('occurrence')) cancelOccurrence(db, actor, householdId, String(form.get('id') ?? ''), String(form.get('occurrence'))); else cancelEvent(db, actor, householdId, String(form.get('id') ?? '')); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.' });
      return fail(400, { message: 'Unable to cancel event.' });
    }
    redirect(303, calendarRedirect(url, 'event-cancelled'));
  },
  addInbox: async ({ request, url }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const input = { title: String(form.get('title') ?? ''), description: String(form.get('description') ?? ''), ownerId: String(form.get('owner') ?? '') }; const id = String(form.get('id') ?? '');
    try { if (id) updateUnscheduled(db, actor, householdId, id, input); else addUnscheduled(db, actor, householdId, input); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.', inboxError: { id, input } });
      return fail(400, { message: 'Unable to save item. Check the details and try again.', inboxError: { id, input } });
    }
    redirect(303, calendarRedirect(url, id ? 'inbox-saved' : 'inbox-added'));
  },
  archive: async ({ request, url }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    try { archiveUnscheduled(db, actor, householdId, String(form.get('id') ?? '')); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.' });
      return fail(400, { message: 'Unable to archive item.' });
    }
    redirect(303, calendarRedirect(url, 'inbox-archived'));
  }
} satisfies Actions;
