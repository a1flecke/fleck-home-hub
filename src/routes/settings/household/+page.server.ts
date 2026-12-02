import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { readIdentityConfig } from '../../../lib/server/config';
import { getIdentityServices } from '../../../lib/server/runtime';
import { parentHouseholds } from '../../../lib/server/parent-household';
import { createInvitation, listHouseholdAccess, revokeInvitation } from '../../../lib/server/invitations';
import { MemberDisableError, disableMember } from '../../../lib/server/household-access';

async function parent(request: Request, url: URL) {
  let services;
  try { services = getIdentityServices(); } catch { error(503, 'Identity service unavailable'); }
  const session = await services.auth.api.getSession({ headers: request.headers });
  if (!session) redirect(303, '/sign-in');
  const households = parentHouseholds(services.db, session.user.id);
  const householdId = url.searchParams.get('household') ?? households[0]?.id;
  if (!householdId || !households.some((item) => item.id === householdId)) error(403, 'No household administration access');
  return { ...services, actor: session.user.id, households, householdId };
}

export const load: PageServerLoad = async ({ request, url }) => {
  const { db, actor, households, householdId } = await parent(request, url);
  const zone = (db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(householdId) as { timezone: string } | undefined)?.timezone ?? 'America/Chicago';
  const formatDate = new Intl.DateTimeFormat('en-US', { timeZone: zone, dateStyle: 'medium' });
  const { members, invitations } = listHouseholdAccess(db, actor, householdId);
  return {
    households,
    householdId,
    currentUserId: actor,
    members: members.map(member => ({ ...member, disabledAtLabel: member.disabledAt !== null ? formatDate.format(new Date(member.disabledAt)) : null })),
    invitations: invitations.map(invitation => ({ ...invitation, expiresAtLabel: formatDate.format(new Date(invitation.expiresAt)) }))
  };
};

export const actions = {
  invite: async ({ request, url }) => {
    const { db, actor, householdId, origin } = await parent(request, url);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const role = form.get('role');
    if (role !== 'parent' && role !== 'kid') return fail(400, { message: 'Choose a parent or child invitation.' });
    try { return { ok: true, invitationLink: `${origin}/accept-invitation#${createInvitation(db, actor, householdId, role)}` }; }
    catch (cause) {
      if (cause instanceof Error && cause.message === 'Not authorized') return fail(403, { role, message: 'Request not authorized.' });
      return fail(400, { role, message: 'The invitation could not be created. Please try again.' });
    }
  },
  revoke: async ({ request, url }) => {
    const { db, actor, householdId, origin } = await parent(request, url);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    try { revokeInvitation(db, actor, householdId, String(form.get('id') ?? '')); }
    catch (cause) {
      if (cause instanceof Error && cause.message === 'Not authorized') return fail(403, { message: 'Request not authorized.' });
      return fail(400, { message: 'That invitation is no longer available. Reload and try again.' });
    }
    return { ok: true, message: 'Invitation revoked.' };
  },
  disable: async ({ request, url }) => {
    const { db, actor, householdId, origin } = await parent(request, url);
    if (request.headers.get('origin') !== origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    try {
      const { changed } = await disableMember(db, readIdentityConfig(process.env), actor, householdId, String(form.get('member') ?? ''));
      return { ok: true, message: changed ? 'Access disabled. They can no longer use this household.' : 'That person already had their access disabled.' };
    } catch (error) {
      if (!(error instanceof MemberDisableError)) return fail(503, { message: 'Access could not be disabled. Please try again.' });
      const code = error.code;
      const messages = { 'last-parent': 'A household must keep at least one active parent.', self: 'You cannot disable your own access.', 'not-authorized': 'Request not authorized.', unavailable: 'That person is not part of this household. Reload and try again.' } as const;
      return fail(code === 'not-authorized' ? 403 : 400, { message: messages[code] });
    }
  }
} satisfies Actions;
