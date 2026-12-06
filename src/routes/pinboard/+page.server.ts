import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isPinCategory, type PinCategory } from '../../lib/pinboard/domain';
import { requestAccess } from '../../lib/server/request-access';
import { createPin, deletePin, listPins, updatePin } from '../../lib/server/pinboard';

async function requireMember(request: Request) {
  const access = await requestAccess(request);
  if (access.status === 'unavailable') error(503, 'Identity service unavailable');
  if (access.status === 'anonymous') redirect(303, '/sign-in');
  if (access.status === 'forbidden') error(403, 'No household access');
  return access;
}

function pinboardRedirect(url: URL, notice: string): string {
  const params = new URLSearchParams();
  const category = url.searchParams.get('category')?.trim();
  const q = url.searchParams.get('q')?.trim();
  if (category) params.set('category', category);
  if (q) params.set('q', q);
  params.set('notice', notice);
  return `/pinboard?${params.toString()}`;
}

export const load: PageServerLoad = async ({ request, url }) => {
  const access = await requireMember(request);
  const rawCategory = url.searchParams.get('category')?.trim().toLowerCase() ?? '';
  const selectedCategory: PinCategory | '' = isPinCategory(rawCategory) ? rawCategory : '';
  const query = url.searchParams.get('q')?.trim() ?? '';

  return {
    role: access.role,
    pins: listPins(access.db, access.userId, access.householdId, { category: selectedCategory, query }),
    selectedCategory,
    query,
    notice: url.searchParams.get('notice')
  };
};

export const actions = {
  save: async ({ request, url }) => {
    const access = await requireMember(request);
    if (request.headers.get('origin') !== access.origin || access.role !== 'parent') {
      return fail(403, { message: 'Request not authorized.' });
    }
    const form = await request.formData();
    const id = String(form.get('id') ?? '').trim();
    const raw = {
      id,
      title: String(form.get('title') ?? ''),
      body: String(form.get('body') ?? ''),
      category: String(form.get('category') ?? 'general'),
      visibility: String(form.get('visibility') ?? 'family'),
      pinned: form.has('pinned')
    };
    try {
      if (id) updatePin(access.db, access.userId, access.householdId, id, raw);
      else createPin(access.db, access.userId, access.householdId, raw);
    } catch {
      return fail(400, {
        message: 'Unable to save note. Enter a title and details and try again.',
        pinError: raw
      });
    }
    redirect(303, pinboardRedirect(url, id ? 'saved' : 'added'));
  },
  remove: async ({ request, url }) => {
    const access = await requireMember(request);
    if (request.headers.get('origin') !== access.origin || access.role !== 'parent') {
      return fail(403, { message: 'Request not authorized.' });
    }
    const form = await request.formData();
    const id = String(form.get('id') ?? '').trim();
    try {
      deletePin(access.db, access.userId, access.householdId, id);
    } catch {
      return fail(400, { message: 'Unable to remove note.' });
    }
    redirect(303, pinboardRedirect(url, 'removed'));
  }
} satisfies Actions;
