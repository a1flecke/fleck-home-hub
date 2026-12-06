import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { occurrenceDates } from '../chores/recurrence';
import { mealTypeOrder, normalizeMealType, type MealType } from '../meals/meal-types';
import { normalizeRecipeDetails, parseRecipeDetailsJson, recipeDetailsForMeal, type RecipeDetails } from '../meals/recipe-details';
import { parseRecipeLink } from '../meals/recipe-link';

export type MealInput = { title: string; date: string; mealType?: MealType; time?: string; servings?: number; ingredients: string; notes?: string; source?: string; recipeUrl?: string; recipeDetails?: RecipeDetails | null; shared: boolean; submissionKey?: string };
export type Meal = { id: string; title: string; date: string; mealType: MealType; time: string | null; servings: number | null; ingredients: string; notes: string | null; source: string | null; recipeUrl: string | null; recipeDetails: RecipeDetails | null; shared: boolean };
export type MealCopySource = Omit<Meal, 'notes'>;
export type MealDraft = { title: string; date: string; mealType: MealType; time: string; servings: number | null; ingredients: string; source: string | null; recipeUrl: string | null; recipeDetails: RecipeDetails | null; shared: boolean; submissionKey?: string };

/** A "Plan again" search is bounded in both the query and the number of returned meals. */
export const MAX_RECENT_MEALS = 40;
export const MAX_RECENT_MEAL_QUERY = 80;

function authorize(db: Database.Database, actor: string, household: string, parent = false) {
  const member = db.prepare('SELECT role FROM active_membership WHERE user_id = ? AND household_id = ?').get(actor, household) as { role: string } | undefined;
  if (!member || (parent && member.role !== 'parent')) throw new Error('Not authorized');
  return member.role;
}

function validate(input: MealInput) {
  const title = input.title.trim(), ingredients = input.ingredients.trim(), notes = input.notes?.trim() || null, source = input.source?.trim() || null, recipeUrl = input.recipeUrl?.trim() || null, submissionKey = input.submissionKey?.trim() || null;
  const mealType = normalizeMealType(input.mealType);
  const recipeDetails = recipeDetailsForMeal(normalizeRecipeDetails(input.recipeDetails), recipeUrl);
  occurrenceDates(input.date, input.date, [0]);
  if (!title || title.length > 120 || ingredients.length > 5000 || (notes && notes.length > 1000) || (source && source.length > 120) || (submissionKey && submissionKey.length > 100) || (input.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) || (input.servings !== undefined && (!Number.isInteger(input.servings) || input.servings < 1 || input.servings > 100))) throw new Error('Invalid meal');
  // The single link rule shared with every meal surface: a link is saved only if it can be shown.
  if (recipeUrl && !parseRecipeLink(recipeUrl)) throw new Error('Invalid recipe URL');
  return { title, mealType, ingredients, notes, source, recipeUrl, recipeDetails, submissionKey };
}

export function createMeal(db: Database.Database, actor: string, household: string, input: MealInput): string {
  return db.transaction(() => {
    authorize(db, actor, household, true);
    const value = validate(input);
    if (value.submissionKey) {
      const existing = db.prepare('SELECT id FROM meal WHERE household_id = ? AND submission_key = ?').get(household, value.submissionKey) as { id: string } | undefined;
      if (existing) return existing.id;
    }
    const id = randomUUID(), now = new Date().toISOString();
    try {
      db.prepare('INSERT INTO meal (id, household_id, title, meal_date, meal_type, meal_time, servings, ingredients, notes, source, recipe_url, recipe_details, submission_key, shared, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, household, value.title, input.date, value.mealType, input.time || null, input.servings ?? null, value.ingredients, value.notes, value.source, value.recipeUrl, value.recipeDetails ? JSON.stringify(value.recipeDetails) : null, value.submissionKey, Number(input.shared), now, now);
    } catch (error) {
      if (value.submissionKey) {
        const existing = db.prepare('SELECT id FROM meal WHERE household_id = ? AND submission_key = ?').get(household, value.submissionKey) as { id: string } | undefined;
        if (existing) return existing.id;
      }
      throw error;
    }
    return id;
  }).immediate();
}

export function updateMeal(db: Database.Database, actor: string, household: string, id: string, input: MealInput): void {
  db.transaction(() => {
    authorize(db, actor, household, true);
    const value = validate(input);
    if (!db.prepare('UPDATE meal SET title = ?, meal_date = ?, meal_type = ?, meal_time = ?, servings = ?, ingredients = ?, notes = ?, source = ?, recipe_url = ?, recipe_details = ?, shared = ?, updated_at = ? WHERE id = ? AND household_id = ?').run(value.title, input.date, value.mealType, input.time || null, input.servings ?? null, value.ingredients, value.notes, value.source, value.recipeUrl, value.recipeDetails ? JSON.stringify(value.recipeDetails) : null, Number(input.shared), new Date().toISOString(), id, household).changes) throw new Error('Meal not found');
  }).immediate();
}

export function listMeals(db: Database.Database, actor: string, household: string, date: string): Meal[] {
  return mealsForRole(db, household, date, date, authorize(db, actor, household));
}

/**
 * Reads at most one seven-day week. The caller cannot request an unbounded history or a
 * different household, and children receive only explicitly shared meals without notes.
 */
export function listMealWeek(db: Database.Database, actor: string, household: string, start: string, end: string): Meal[] {
  const role = authorize(db, actor, household);
  if (occurrenceDates(start, end, [0, 1, 2, 3, 4, 5, 6]).length !== 7) throw new Error('Invalid meal week');
  return mealsForRole(db, household, start, end, role);
}

/** Moves one meal to another validated date without changing its recipe, notes or sharing. */
export function moveMeal(db: Database.Database, actor: string, household: string, id: string, date: string): void {
  db.transaction(() => {
    authorize(db, actor, household, true);
    occurrenceDates(date, date, [0]);
    if (!db.prepare('UPDATE meal SET meal_date = ?, updated_at = ? WHERE id = ? AND household_id = ?').run(date, new Date().toISOString(), id, household).changes) throw new Error('Meal not found');
  }).immediate();
}

export function removeMeal(db: Database.Database, actor: string, household: string, id: string): void {
  db.transaction(() => {
    authorize(db, actor, household, true);
    if (!db.prepare('DELETE FROM meal WHERE id = ? AND household_id = ?').run(id, household).changes) throw new Error('Meal not found');
  }).immediate();
}

/**
 * Shared meals only, with private notes withheld. Performs NO caller authorization: `household` must
 * come from a verified member session or display credential. Only display.ts and listMeals may call it.
 */
export function householdSharedMeals(db: Database.Database, household: string, date: string): Meal[] {
  return mealsForRole(db, household, date, date, 'kid');
}

const copyColumns = 'id, title, meal_date AS date, meal_type AS mealType, meal_time AS time, servings, ingredients, source, recipe_url AS recipeUrl, recipe_details AS recipeDetailsJson, shared';

function copySourceFromRow(row: Omit<MealCopySource, 'recipeDetails'> & { recipeDetailsJson: string | null }): MealCopySource {
  const { recipeDetailsJson, ...meal } = row;
  return { ...meal, recipeDetails: recipeDetailsForMeal(parseRecipeDetailsJson(recipeDetailsJson), row.recipeUrl), shared: !!row.shared };
}

/**
 * Parents can search the household's saved dinners by title. Notes are never returned, and the
 * result is capped so the selection cannot grow into an unbounded history page.
 */
export function recentMeals(db: Database.Database, actor: string, household: string, query = ''): MealCopySource[] {
  authorize(db, actor, household, true);
  const term = query.trim();
  if (term.length > MAX_RECENT_MEAL_QUERY) throw new Error('Invalid meal search');
  const rows = term
    ? db.prepare(`SELECT ${copyColumns} FROM meal WHERE household_id = ? AND instr(lower(title), lower(?)) > 0 ORDER BY meal_date DESC, updated_at DESC, id LIMIT ?`).all(household, term, MAX_RECENT_MEALS)
    : db.prepare(`SELECT ${copyColumns} FROM meal WHERE household_id = ? ORDER BY meal_date DESC, updated_at DESC, id LIMIT ?`).all(household, MAX_RECENT_MEALS);
  return (rows as (Omit<MealCopySource, 'recipeDetails'> & { recipeDetailsJson: string | null })[]).map(copySourceFromRow);
}

/** Reads one source meal for a copy without exposing private notes, or throws if it is gone. */
export function mealCopySource(db: Database.Database, actor: string, household: string, id: string): MealCopySource {
  authorize(db, actor, household, true);
  const row = db.prepare(`SELECT ${copyColumns} FROM meal WHERE id = ? AND household_id = ?`).get(id, household) as (Omit<MealCopySource, 'recipeDetails'> & { recipeDetailsJson: string | null }) | undefined;
  if (!row) throw new Error('Meal not found');
  return copySourceFromRow(row);
}

/** Validates editable copy fields with the same rules as a saved meal, without writing a row. */
export function normalizeMealDraft(input: MealInput): MealDraft {
  const value = validate(input);
  return {
    title: value.title,
    date: input.date,
    mealType: value.mealType,
    time: input.time || '',
    servings: input.servings ?? null,
    ingredients: value.ingredients,
    source: value.source,
    recipeUrl: value.recipeUrl,
    recipeDetails: value.recipeDetails,
    shared: !!input.shared,
    submissionKey: value.submissionKey ?? undefined
  };
}

function mealsForRole(db: Database.Database, household: string, start: string, end: string, role: string): Meal[] {
  occurrenceDates(start, end, [0, 1, 2, 3, 4, 5, 6]);
  const rows = db.prepare('SELECT id, title, meal_date AS date, meal_type AS mealType, meal_time AS time, servings, ingredients, notes, source, recipe_url AS recipeUrl, recipe_details AS recipeDetailsJson, shared FROM meal WHERE household_id = ? AND meal_date BETWEEN ? AND ? ORDER BY meal_date, meal_time, title, id').all(household, start, end) as (Omit<Meal, 'shared' | 'recipeDetails'> & { shared: number; recipeDetailsJson: string | null })[];
  return rows
    .filter(row => role === 'parent' || row.shared)
    .map(row => {
      const { recipeDetailsJson, ...meal } = row;
      return { ...meal, mealType: normalizeMealType(meal.mealType), recipeDetails: recipeDetailsForMeal(parseRecipeDetailsJson(recipeDetailsJson), row.recipeUrl), notes: role === 'parent' ? row.notes : null, shared: !!row.shared };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || mealTypeOrder[a.mealType] - mealTypeOrder[b.mealType] || (a.time ?? '').localeCompare(b.time ?? '') || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}
