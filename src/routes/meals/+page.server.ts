import { error, fail, redirect } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import type { Actions, PageServerLoad } from './$types';
import { localDate, occurrenceDates } from '../../lib/chores/recurrence';
import { mealDayLabel, mealWeekLabel, shiftWeek, weekDates, weekStart } from '../../lib/meals/week';
import { normalizeMealType } from '../../lib/meals/meal-types';
import { parseRecipeDetailsJson, type RecipeDetails } from '../../lib/meals/recipe-details';
import { parseRecipeLink } from '../../lib/meals/recipe-link';
import { createMeal, listMealWeek, moveMeal, removeMeal, updateMeal, type MealInput } from '../../lib/server/meals';
import { saveMealToRecipeBox } from '../../lib/server/recipe-box';
import { confirmMealIngredients, IngredientConflictError, IngredientValidationError, reviewMealIngredients, StaleIngredientSelectionError } from '../../lib/server/groceries';
import { ingredientActions, type IngredientAction, type IngredientDecision, type IngredientReviewOverrides } from '../../lib/grocery/handoff';
import { mealAccess } from '../../lib/server/meal-access';
import { previewRecipe } from '../../lib/server/recipe-preview';

const principal = mealAccess;

type DraftInput = { id: string; title: string; date: string; mealType: string; time: string; servings: string; ingredients: string; notes: string; source: string; recipeUrl: string; submissionKey: string; suggestedTitle: string; mode: string; shared: boolean; recipeDetails: RecipeDetails | null };

function draftFrom(raw: DraftInput, recipeDetails: RecipeDetails | null) {
  return { recipeUrl: raw.recipeUrl, title: raw.title, date: raw.date, mealType: raw.mealType, time: raw.time, servings: raw.servings, ingredients: raw.ingredients, notes: raw.notes, source: raw.source, shared: raw.shared, submissionKey: raw.submissionKey || randomUUID(), suggestedTitle: raw.suggestedTitle, mode: 'recipeLink', recipeDetails };
}

export const load: PageServerLoad = async ({ request, url }) => {
  const { db, actor, householdId, role } = await principal(request);
  const settings = db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(householdId) as { timezone: string } | undefined;
  const today = localDate(new Date(), settings?.timezone ?? 'America/Chicago');
  const requestedDate = url.searchParams.get('date');
  const requestedWeek = url.searchParams.get('week');
  try {
    if (requestedDate) occurrenceDates(requestedDate, requestedDate, [0]);
    if (requestedWeek) occurrenceDates(requestedWeek, requestedWeek, [0]);
    const start = requestedWeek ? weekStart(requestedWeek) : weekStart(requestedDate ?? today);
    const days = weekDates(start);
    const focus = requestedDate && requestedDate >= days[0] && requestedDate <= days[6] ? requestedDate : (today >= days[0] && today <= days[6] ? today : days[0]);
    const meals = listMealWeek(db, actor, householdId, days[0], days[6]);
    const weekDays = days.map(date => ({ date, label: mealDayLabel(date), isToday: date === today, meals: meals.filter(meal => meal.date === date) }));
    return {
      date: focus,
      today,
      role,
      weekStart: start,
      weekLabel: mealWeekLabel(start),
      previousWeek: shiftWeek(start, -1),
      nextWeek: shiftWeek(start, 1),
      currentWeek: weekStart(today),
      weekDays,
      plan: url.searchParams.get('plan') === '1',
      submissionKey: randomUUID()
    };
  } catch { error(400, 'Invalid meal date'); }
};

export const actions = {
  draft: async ({ request }) => {
    const { origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const recipeUrl = String(form.get('recipeUrl') ?? '').trim(), date = String(form.get('date') ?? '').trim();
    const recipeLinkError = { recipeUrl };
    const link = parseRecipeLink(recipeUrl);
    if (!link) return fail(400, { message: 'Enter a valid HTTPS recipe link, then review the draft.', recipeLinkError });
    try { if (occurrenceDates(date, date, [0, 1, 2, 3, 4, 5, 6]).length !== 1) throw new Error('Invalid date'); } catch { return fail(400, { message: 'Choose a valid dinner date, then review the draft.', recipeLinkError }); }
    return { recipeDraft: { recipeUrl: link.url, title: link.suggestedTitle ?? '', date, submissionKey: randomUUID(), suggestedTitle: link.suggestedTitle ?? '', mode: 'recipeLink', recipeDetails: null } };
  },
  save: async ({ request, fetch }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const raw: DraftInput = { id: String(form.get('id') ?? ''), title: String(form.get('title') ?? ''), date: String(form.get('date') ?? ''), mealType: String(form.get('mealType') ?? 'dinner'), time: String(form.get('time') ?? ''), servings: String(form.get('servings') ?? ''), ingredients: String(form.get('ingredients') ?? ''), notes: String(form.get('notes') ?? ''), source: String(form.get('source') ?? ''), recipeUrl: String(form.get('recipeUrl') ?? ''), submissionKey: String(form.get('submissionKey') ?? ''), suggestedTitle: String(form.get('suggestedTitle') ?? ''), mode: String(form.get('mode') ?? ''), shared: form.has('shared'), recipeDetails: parseRecipeDetailsJson(String(form.get('recipeDetails') ?? '')) };
    if (String(form.get('intent') ?? 'save') === 'preview') {
      const link = parseRecipeLink(raw.recipeUrl);
      const existing = link && link.provider?.id === 'emeals' && raw.recipeDetails?.sourceUrl === link.url ? raw.recipeDetails : null;
      if (!link || link.provider?.id !== 'emeals') return { message: 'Recipe details can only be previewed from an eMeals link. You can still save this meal.', recipeDraft: draftFrom(raw, null) };
      const preview = await previewRecipe(link.url, fetch);
      if (preview.status !== 'ok') return { message: 'Could not read recipe details from eMeals. You can still save the link-only meal.', recipeDraft: draftFrom(raw, existing) };
      const current = raw.title.trim(), suggested = raw.suggestedTitle.trim(), providerTitle = preview.details.title ?? '';
      const useProviderTitle = !current || (!!suggested && current === suggested);
      const title = useProviderTitle ? providerTitle || current : current;
      const nextSuggested = useProviderTitle && providerTitle ? providerTitle : raw.suggestedTitle;
      return { message: 'Recipe details loaded from eMeals. Review and save when ready.', recipeDraft: { ...draftFrom({ ...raw, title }, preview.details), suggestedTitle: nextSuggested } };
    }
    try {
      const input: MealInput = { ...raw, mealType: normalizeMealType(raw.mealType), servings: raw.servings ? Number(raw.servings) : undefined };
      if (raw.id) updateMeal(db, actor, householdId, raw.id, input); else createMeal(db, actor, householdId, input);
    }
    catch { return fail(400, { message: 'Unable to save meal. Check its details and use an HTTPS recipe link.', mealError: raw }); }
    redirect(303, `/meals?date=${encodeURIComponent(raw.date)}`);
  },
  saveToRecipes: async ({ request }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData();
    const id = String(form.get('id') ?? '');
    try {
      saveMealToRecipeBox(db, actor, householdId, id);
      return { message: 'Saved to Recipe Box.' };
    } catch {
      return fail(400, { message: 'Unable to save this meal to Recipe Box.' });
    }
  },
  move: async ({ request }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), id = String(form.get('id') ?? ''), date = String(form.get('date') ?? '').trim();
    try { moveMeal(db, actor, householdId, id, date); }
    catch { return fail(400, { message: 'Unable to move this meal. Choose a valid date and try again.', moveError: { id, date } }); }
    redirect(303, `/meals?date=${encodeURIComponent(date)}`);
  },
  remove: async ({ request }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), id = String(form.get('id') ?? ''), returnDate = String(form.get('returnDate') ?? '').trim();
    try { removeMeal(db, actor, householdId, id); }
    catch { return fail(400, { message: 'Unable to remove this meal. Refresh the week and try again.', removeError: id }); }
    let destination = '/meals';
    try { occurrenceDates(returnDate, returnDate, [0]); destination = `/meals?date=${encodeURIComponent(returnDate)}`; } catch { /* keep the default week */ }
    redirect(303, destination);
  },
  ingredients: async ({ request }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), id = String(form.get('id') ?? ''), selections = form.getAll('ingredient').map(String).filter(Boolean);
    try { return { ingredientReview: reviewMealIngredients(db, actor, householdId, id, selections) }; }
    catch { return fail(400, { message: 'Choose ingredients to review.', ingredientError: { id, selections } }); }
  },
  ingredientsConfirm: async ({ request }) => {
    const { db, actor, householdId, origin, role } = await principal(request);
    if (request.headers.get('origin') !== origin || role !== 'parent') return fail(403, { message: 'Request not authorized.' });
    const form = await request.formData(), id = String(form.get('id') ?? ''), decisions = ingredientDecisions(form);
    if (!decisions) return fail(400, { message: 'Choose ingredients to add.' });

    let result: { added: number; skipped: number };
    try { result = confirmMealIngredients(db, actor, householdId, id, decisions); }
    catch (err) {
      if (err instanceof IngredientConflictError) {
        try {
          const ingredientReview = reviewMealIngredients(db, actor, householdId, id, decisions.map(decision => decision.key), reviewOverrides(decisions, err.keys));
          return fail(409, { message: 'An item now matches the grocery list. Choose Keep separate duplicate or Skip, then confirm again.', ingredientReview });
        } catch { return fail(409, { message: 'The grocery list changed. Review the ingredients again.' }); }
      }
      if (err instanceof IngredientValidationError) {
        try {
          const ingredientReview = reviewMealIngredients(db, actor, householdId, id, decisions.map(decision => decision.key), reviewOverrides(decisions));
          return fail(400, { message: 'Check each item name, quantity and unit, then confirm again.', ingredientReview });
        } catch { return fail(400, { message: 'Check each item name, quantity and unit.' }); }
      }
      if (err instanceof StaleIngredientSelectionError) return fail(400, { message: 'This meal changed. Select its ingredients again.' });
      return fail(400, { message: 'Unable to add ingredients. Review the meal and try again.' });
    }
    redirect(303, `/groceries?added=${result.added}&skipped=${result.skipped}`);
  }
} satisfies Actions;

function ingredientDecisions(form: FormData): IngredientDecision[] | null {
  const rowCount = Number(form.get('rowCount'));
  if (!Number.isInteger(rowCount) || rowCount < 1 || rowCount > 100) return null;
  const decisions: IngredientDecision[] = [];
  for (let index = 0; index < rowCount; index += 1) {
    const action = String(form.get(`action-${index}`) ?? '');
    if (!ingredientActions.includes(action as IngredientAction)) return null;
    decisions.push({
      key: String(form.get(`key-${index}`) ?? ''),
      line: String(form.get(`line-${index}`) ?? ''),
      action: action as IngredientAction,
      name: String(form.get(`name-${index}`) ?? ''),
      quantity: String(form.get(`quantity-${index}`) ?? ''),
      unit: String(form.get(`unit-${index}`) ?? '')
    });
  }
  return decisions;
}

function reviewOverrides(decisions: IngredientDecision[], skipKeys: string[] = []): IngredientReviewOverrides {
  const skip = new Set(skipKeys);
  return Object.fromEntries(decisions.map(decision => [decision.key, {
    action: skip.has(decision.key) ? 'skip' as const : decision.action,
    name: decision.name,
    quantity: decision.quantity,
    unit: decision.unit
  }]));
}
