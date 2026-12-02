import { randomUUID } from 'node:crypto';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { checklistFilter } from '../../../lib/checklists/readiness';
import { requestAccess } from '../../../lib/server/request-access';
import { addChecklistItems, ChecklistConflict, getChecklist, getChecklistEventLink, listChecklistAssignees, removeChecklistItem, saveChecklistTemplate, setItemCompletion, updateChecklist, updateChecklistItem } from '../../../lib/server/checklists';

async function principal(request: Request) {
  const access = await requestAccess(request);
  if (access.status === 'anonymous') redirect(303, '/sign-in');
  if (access.status === 'unavailable') error(503, 'Identity service unavailable');
  if (access.status === 'forbidden') error(403, 'No household access');
  return access;
}

export const load: PageServerLoad = async ({ request, params, url }) => {
  const { db, userId, householdId, role } = await principal(request);
  try {
    const { items, ...list } = getChecklist(db, userId, householdId, params.id);
    const zone = (db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(householdId) as { timezone: string } | undefined)?.timezone ?? 'America/Chicago';
    const formatCompleted = new Intl.DateTimeFormat('en-US', { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' });
    return {
      role,
      filter: checklistFilter(url.searchParams.get('items')),
      assignees: role === 'parent' && !list.archived ? listChecklistAssignees(db, userId, householdId) : [],
      eventLink: role === 'parent' ? getChecklistEventLink(db, userId, householdId, params.id) : null,
      addRequestId: role === 'parent' ? randomUUID() : null,
      list: { ...list, items: items.map(({ id, name, completed, completedByName, completedAt, version, assignedTo, assigneeName, assigneeActive }) => ({
        id, name, completed, completedByName, completedAt,
        completedAtLabel: completed && completedAt ? formatCompleted.format(new Date(completedAt)) : null,
        version, assigneeName, assigneeActive,
        assignedTo: role === 'parent' ? assignedTo : null,
        mine: assignedTo === userId, unassigned: assignedTo === null,
        canComplete: role === 'parent' || assignedTo === userId || assignedTo === null
      })) }
    };
  }
  catch { error(404, 'List not found'); }
};

function listPath(id: string, url: URL) {
  const filter = checklistFilter(url.searchParams.get('items'));
  return filter === 'all' ? `/lists/${id}` : `/lists/${id}?items=${filter}`;
}

export const actions = {
  saveTemplate: async ({ request, params }) => {
    const access = await principal(request);
    if (access.role !== 'parent' || request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    let id: string;
    try { id = saveChecklistTemplate(access.db, access.userId, access.householdId, params.id); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.' });
      if (err instanceof Error && err.message === 'Checklist not found') return fail(404, { message: 'This list is no longer available.' });
      throw err;
    }
    redirect(303, `/lists/templates/${id}`);
  },
  add: async ({ request, params, url }) => {
    const access = await principal(request);
    if (access.role !== 'parent' || request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), text = String(form.get('text') ?? '');
    const addRequestId = String(form.get('requestId') ?? '');
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (!lines.length) return fail(400, { message: 'Enter at least one item to add.', addText: text, addRequestId });
    if (lines.length > 100) return fail(400, { message: 'Add up to 100 items at a time.', addText: text, addRequestId });
    if (text.length > 12000 || lines.some(line => line.length > 120)) {
      return fail(400, { message: 'Check your items and try again. Each item must be 120 characters or fewer.', addText: text, addRequestId });
    }
    try { addChecklistItems(access.db, access.userId, access.householdId, params.id, text, addRequestId); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.', addText: text, addRequestId });
      if (err instanceof Error && err.message === 'Checklist archived') return fail(409, { message: 'This list is archived. Reopen it before adding items.', addText: text, addRequestId });
      if (err instanceof Error && err.message === 'Checklist not found') return fail(404, { message: 'This list is no longer available.', addText: text, addRequestId });
      if (err instanceof Error && err.message === 'Too many items') return fail(400, { message: 'A list can hold up to 500 items. Remove some items before adding more.', addText: text, addRequestId });
      if (err instanceof Error && (err.message === 'Invalid items' || err.message === 'Invalid request')) {
        return fail(400, { message: 'Check your items and try again. Each item must be 120 characters or fewer.', addText: text, addRequestId });
      }
      throw err;
    }
    redirect(303, listPath(params.id, url));
  },
  completion: async ({ request, params, url }) => {
    const access = await principal(request);
    if (request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), state = form.get('completed');
    if (state !== 'yes' && state !== 'no') return fail(400, { message: 'Invalid update.' });
    try { setItemCompletion(access.db, access.userId, access.householdId, params.id, String(form.get('id') ?? ''), Number(form.get('version')), state === 'yes'); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.' });
      if (err instanceof Error && err.message === 'Checklist archived') return fail(409, { message: 'This list is archived. Refresh and try again.' });
      if (err instanceof Error && err.message === 'Checklist not found') return fail(404, { message: 'This list is no longer available.' });
      if (err instanceof ChecklistConflict || (err instanceof Error && err.message === 'Invalid update')) {
        return fail(409, { message: 'This item changed or is no longer available. Refresh and try again.' });
      }
      throw err;
    }
    redirect(303, listPath(params.id, url));
  },
  update: async ({ request, params, url }) => {
    const access = await principal(request);
    if (access.role !== 'parent' || request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const input = { name: String(form.get('name') ?? ''), description: String(form.get('description') ?? ''), targetDate: String(form.get('targetDate') ?? ''), shared: form.get('shared') === 'yes', archived: form.get('archived') === 'yes' };
    const version = Number(form.get('version'));
    try { updateChecklist(access.db, access.userId, access.householdId, params.id, version, input); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.', editList: { ...input, version } });
      const conflict = err instanceof ChecklistConflict;
      return fail(conflict ? 409 : 400, {
        message: conflict ? 'Someone changed this list. Reload to review the latest details before saving your draft.' : 'The list could not be saved. Check its name and date and try again.',
        editList: { ...input, version }
      });
    }
    redirect(303, listPath(params.id, url));
  },
  editItem: async ({ request, params, url }) => {
    const access = await principal(request);
    if (access.role !== 'parent' || request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), id = String(form.get('id') ?? ''), name = String(form.get('name') ?? '');
    const version = Number(form.get('version'));
    const assignedTo = form.has('assignedTo') ? String(form.get('assignedTo')) || null : undefined;
    try { updateChecklistItem(access.db, access.userId, access.householdId, params.id, id, version, name, assignedTo); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.', editItem: { id, name, version, assignedTo } });
      if (err instanceof Error && err.message === 'Checklist archived') return fail(409, { message: 'This list is archived. Reopen it before editing items.', editItem: { id, name, version, assignedTo } });
      if (err instanceof Error && err.message === 'Checklist not found') return fail(404, { message: 'This list is no longer available.', editItem: { id, name, version, assignedTo } });
      const conflict = err instanceof ChecklistConflict;
      const inactive = err instanceof Error && err.message === 'Choose an active household member';
      const message = conflict
        ? 'Someone changed this item. Reload to review the latest version before saving your draft.'
        : inactive ? 'Choose an active household member or leave the item unassigned.' : 'The item could not be saved. Check its name and try again.';
      return fail(conflict ? 409 : 400, { message, editItem: { id, name, version, assignedTo } });
    }
    const filter = checklistFilter(url.searchParams.get('items'));
    const changesFilter = assignedTo !== undefined && (
      (filter === 'my' && assignedTo !== access.userId) || (filter === 'unassigned' && assignedTo !== null)
    );
    redirect(303, changesFilter ? `/lists/${params.id}` : listPath(params.id, url));
  },
  remove: async ({ request, params, url }) => {
    const access = await principal(request);
    if (access.role !== 'parent' || request.headers.get('origin') !== access.origin) return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    try { removeChecklistItem(access.db, access.userId, access.householdId, params.id, String(form.get('id') ?? ''), Number(form.get('version'))); }
    catch (err) {
      if (err instanceof Error && err.message === 'Not authorized') return fail(403, { message: 'Request not authorized.' });
      if (err instanceof Error && err.message === 'Checklist archived') return fail(409, { message: 'This list is archived. Refresh and try again.' });
      if (err instanceof Error && err.message === 'Checklist not found') return fail(404, { message: 'This list is no longer available.' });
      if (err instanceof Error && (err.message === 'Item changed or completed' || err.message === 'Invalid update')) {
        return fail(409, { message: 'This item changed or is already completed. Refresh and try again.' });
      }
      throw err;
    }
    redirect(303, listPath(params.id, url));
  }
} satisfies Actions;
