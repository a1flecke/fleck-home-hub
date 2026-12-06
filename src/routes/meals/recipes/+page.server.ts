import { fail, redirect } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import type { Actions, PageServerLoad } from './$types';
import { localDate } from '../../../lib/chores/recurrence';
import { isMealType, type MealType } from '../../../lib/meals/meal-types';
import { mealAccess } from '../../../lib/server/meal-access';
import {
  createRecipe,
  deleteRecipe,
  listRecipes,
  scheduleRecipe,
  updateRecipe
} from '../../../lib/server/recipe-box';

function filterRedirect(url: URL, notice: string): string {
  const params = new URLSearchParams();
  const q = url.searchParams.get('q')?.trim();
  const tag = url.searchParams.get('tag')?.trim();
  const type = url.searchParams.get('type')?.trim();
  if (q) params.set('q', q);
  if (tag) params.set('tag', tag);
  if (type) params.set('type', type);
  params.set('notice', notice);
  return `/meals/recipes?${params.toString()}`;
}

export const load: PageServerLoad = async ({ request, url }) => {
  const { db, actor, householdId, role } = await mealAccess(request);
  const settings = db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(householdId) as { timezone: string } | undefined;
  const today = localDate(new Date(), settings?.timezone ?? 'America/Chicago');

  const query = url.searchParams.get('q')?.trim() ?? '';
  const tag = url.searchParams.get('tag')?.trim().toLowerCase() ?? '';
  const rawType = url.searchParams.get('type')?.trim().toLowerCase() ?? '';
  const selectedType: MealType | '' = isMealType(rawType) ? rawType : '';

  const allRecipes = listRecipes(db, actor, householdId);
  const allTags = [...new Set(allRecipes.flatMap(recipe => recipe.tagList))].sort();
  const recipes = listRecipes(db, actor, householdId, { query, tag, mealType: selectedType });

  return {
    role,
    today,
    recipes,
    allTags,
    query,
    tag,
    selectedType,
    notice: url.searchParams.get('notice'),
    submissionKey: randomUUID()
  };
};

export const actions = {
  save: async ({ request, url }) => {
    const { db, actor, householdId, origin, role } = await mealAccess(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const id = String(form.get('id') ?? '').trim();
    const raw = {
      id,
      title: String(form.get('title') ?? ''),
      mealType: String(form.get('mealType') ?? 'dinner'),
      servings: String(form.get('servings') ?? ''),
      ingredients: String(form.get('ingredients') ?? ''),
      notes: String(form.get('notes') ?? ''),
      source: String(form.get('source') ?? ''),
      recipeUrl: String(form.get('recipeUrl') ?? ''),
      tags: String(form.get('tags') ?? '')
    };
    const input = {
      title: raw.title,
      mealType: raw.mealType,
      servings: raw.servings ? Number(raw.servings) : undefined,
      ingredients: raw.ingredients,
      notes: raw.notes,
      source: raw.source,
      recipeUrl: raw.recipeUrl,
      tags: raw.tags
    };
    try {
      if (id) updateRecipe(db, actor, householdId, id, input);
      else createRecipe(db, actor, householdId, input);
    } catch (err) {
      return fail(400, {
        message: err instanceof Error ? err.message : 'Unable to save recipe. Check the details and try again.',
        recipeError: raw
      });
    }
    redirect(303, filterRedirect(url, id ? 'saved' : 'added'));
  },
  schedule: async ({ request }) => {
    const { db, actor, householdId, origin, role } = await mealAccess(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const id = String(form.get('id') ?? '').trim();
    const date = String(form.get('date') ?? '').trim();
    const mealType = String(form.get('mealType') ?? '').trim();
    const time = String(form.get('time') ?? '').trim();
    const shared = form.has('shared');
    const submissionKey = String(form.get('submissionKey') ?? '').trim();
    try {
      scheduleRecipe(db, actor, householdId, id, { date, mealType: mealType || undefined, time: time || undefined, shared, submissionKey: submissionKey || undefined });
    } catch {
      return fail(400, {
        message: 'Unable to schedule recipe. Choose a valid date and try again.',
        scheduleError: { id, date, mealType, time, shared }
      });
    }
    redirect(303, `/meals?date=${encodeURIComponent(date)}`);
  },
  remove: async ({ request, url }) => {
    const { db, actor, householdId, origin, role } = await mealAccess(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const id = String(form.get('id') ?? '').trim();
    try {
      deleteRecipe(db, actor, householdId, id);
    } catch {
      return fail(400, { message: 'Unable to remove recipe.' });
    }
    redirect(303, filterRedirect(url, 'removed'));
  }
} satisfies Actions;
