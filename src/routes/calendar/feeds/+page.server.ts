import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getIdentityServices } from '../../../lib/server/runtime';
import {
  addExternalFeed,
  createCalendarFeedToken,
  listCalendarFeedTokens,
  listExternalFeeds,
  removeExternalFeed,
  revokeCalendarFeedToken,
  syncExternalFeed
} from '../../../lib/server/calendar-feeds';

async function requireParent(request: Request) {
  let services;
  try { services = getIdentityServices(); } catch { error(503, 'Identity service unavailable'); }
  const session = await services.auth.api.getSession({ headers: request.headers });
  if (!session) redirect(303, '/sign-in');
  const member = services.db.prepare(
    'SELECT household_id AS householdId, role FROM active_membership WHERE user_id = ? ORDER BY household_id LIMIT 1'
  ).get(session.user.id) as { householdId: string; role: 'parent' | 'kid' } | undefined;
  if (!member || member.role !== 'parent') error(403, 'Only parents can manage calendar feeds.');
  return { ...services, actor: session.user.id, householdId: member.householdId };
}

export const load: PageServerLoad = async ({ request }) => {
  const { db, actor, householdId, origin } = await requireParent(request);
  return {
    origin,
    tokens: listCalendarFeedTokens(db, actor, householdId),
    externalFeeds: listExternalFeeds(db, actor, householdId)
  };
};

export const actions = {
  createToken: async ({ request }) => {
    const { db, actor, householdId, origin } = await requireParent(request);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const label = String(form.get('label') ?? '');
    try {
      const created = createCalendarFeedToken(db, actor, householdId, label);
      return {
        ok: true,
        message: 'Subscription link created. Copy it now—it will not be shown again.',
        createdFeed: {
          label: created.label,
          url: `${origin}/calendar/feed/${created.token}`
        }
      };
    } catch (err) {
      return fail(400, {
        message: err instanceof Error ? err.message : 'Unable to create subscription link.',
        tokenError: { label }
      });
    }
  },
  revokeToken: async ({ request }) => {
    const { db, actor, householdId, origin } = await requireParent(request);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const id = String(form.get('id') ?? '');
    try {
      revokeCalendarFeedToken(db, actor, householdId, id);
      return { ok: true, message: 'Subscription link revoked.' };
    } catch (err) {
      return fail(400, { message: err instanceof Error ? err.message : 'Unable to revoke subscription link.' });
    }
  },
  addFeed: async ({ request }) => {
    const { db, actor, householdId, origin } = await requireParent(request);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const name = String(form.get('name') ?? '');
    const url = String(form.get('url') ?? '');
    try {
      addExternalFeed(db, actor, householdId, name, url);
      return { ok: true, message: 'External calendar feed added. Select Sync now to pull events.' };
    } catch (err) {
      return fail(400, {
        message: err instanceof Error ? err.message : 'Unable to add external calendar feed.',
        feedError: { name, url }
      });
    }
  },
  syncFeed: async ({ request }) => {
    const { db, actor, householdId, origin } = await requireParent(request);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const id = String(form.get('id') ?? '');
    try {
      const result = await syncExternalFeed(db, actor, householdId, id);
      return {
        ok: true,
        message: `Synced external calendar: ${result.added} ${result.added === 1 ? 'event' : 'events'} added, ${result.skipped} skipped.`
      };
    } catch (err) {
      return fail(400, { message: err instanceof Error ? err.message : 'Unable to sync external calendar.' });
    }
  },
  removeFeed: async ({ request }) => {
    const { db, actor, householdId, origin } = await requireParent(request);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const id = String(form.get('id') ?? '');
    try {
      removeExternalFeed(db, actor, householdId, id);
      return { ok: true, message: 'External calendar feed removed.' };
    } catch (err) {
      return fail(400, { message: err instanceof Error ? err.message : 'Unable to remove external calendar feed.' });
    }
  }
} satisfies Actions;
