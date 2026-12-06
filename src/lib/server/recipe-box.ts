import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { occurrenceDates } from '../chores/recurrence';
import { normalizeMealType, normalizeRecipeTags, parseRecipeTags, type MealType } from '../meals/meal-types';
import { parseRecipeLink } from '../meals/recipe-link';

export type RecipeInput = {
  title: string;
  mealType?: MealType | string;
  servings?: number;
  ingredients: string;
  notes?: string;
  source?: string;
  recipeUrl?: string;
  tags?: string;
};

export type RecipeBoxItem = {
  id: string;
  title: string;
  mealType: MealType;
  servings: number | null;
  ingredients: string;
  notes: string | null;
  source: string | null;
  recipeUrl: string | null;
  tags: string;
  tagList: string[];
};

const MAX_RECIPES = 200;

function authorize(db: Database.Database, actor: string, household: string, parent = false): 'parent' | 'kid' {
  const member = db.prepare('SELECT role FROM active_membership WHERE user_id = ? AND household_id = ?').get(actor, household) as { role: 'parent' | 'kid' } | undefined;
  if (!member || (parent && member.role !== 'parent')) throw new Error('Not authorized');
  return member.role;
}

function validateRecipe(input: RecipeInput) {
  const title = input.title.trim();
  const mealType = normalizeMealType(input.mealType);
  const ingredients = input.ingredients.trim();
  const notes = input.notes?.trim() || null;
  const source = input.source?.trim() || null;
  const recipeUrl = input.recipeUrl?.trim() || null;
  const tags = normalizeRecipeTags(input.tags);
  if (
    !title ||
    title.length > 120 ||
    ingredients.length > 5000 ||
    (notes && notes.length > 1000) ||
    (source && source.length > 120) ||
    (input.servings !== undefined && (!Number.isInteger(input.servings) || input.servings < 1 || input.servings > 100))
  ) {
    throw new Error('Invalid recipe');
  }
  if (recipeUrl && !parseRecipeLink(recipeUrl)) throw new Error('Invalid recipe URL');
  return { title, mealType, servings: input.servings ?? null, ingredients, notes, source, recipeUrl, tags };
}

export function createRecipe(db: Database.Database, actor: string, household: string, input: RecipeInput): string {
  const values = validateRecipe(input);
  const id = randomUUID();
  const now = new Date().toISOString();
  db.transaction(() => {
    authorize(db, actor, household, true);
    db.prepare(
      'INSERT INTO recipe_box_item (id, household_id, title, meal_type, servings, ingredients, notes, source, recipe_url, tags, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      household,
      values.title,
      values.mealType,
      values.servings,
      values.ingredients,
      values.notes,
      values.source,
      values.recipeUrl,
      values.tags,
      actor,
      now,
      now
    );
  }).immediate();
  return id;
}

export function updateRecipe(db: Database.Database, actor: string, household: string, id: string, input: RecipeInput): void {
  const values = validateRecipe(input);
  const now = new Date().toISOString();
  db.transaction(() => {
    authorize(db, actor, household, true);
    const updated = db.prepare(
      'UPDATE recipe_box_item SET title = ?, meal_type = ?, servings = ?, ingredients = ?, notes = ?, source = ?, recipe_url = ?, tags = ?, updated_at = ? WHERE id = ? AND household_id = ?'
    ).run(
      values.title,
      values.mealType,
      values.servings,
      values.ingredients,
      values.notes,
      values.source,
      values.recipeUrl,
      values.tags,
      now,
      id,
      household
    );
    if (!updated.changes) throw new Error('Recipe not found');
  }).immediate();
}

export function deleteRecipe(db: Database.Database, actor: string, household: string, id: string): void {
  db.transaction(() => {
    authorize(db, actor, household, true);
    const deleted = db.prepare('DELETE FROM recipe_box_item WHERE id = ? AND household_id = ?').run(id, household);
    if (!deleted.changes) throw new Error('Recipe not found');
  }).immediate();
}

export function listRecipes(
  db: Database.Database,
  actor: string,
  household: string,
  filters?: { query?: string; tag?: string; mealType?: MealType | '' }
): RecipeBoxItem[] {
  const role = authorize(db, actor, household);
  const query = (filters?.query ?? '').trim().toLowerCase();
  const tag = (filters?.tag ?? '').trim().toLowerCase();
  const mealType = filters?.mealType ? normalizeMealType(filters.mealType) : '';

  const rows = db.prepare(`
    SELECT id, title, meal_type AS mealType, servings, ingredients, notes, source, recipe_url AS recipeUrl, tags
    FROM recipe_box_item
    WHERE household_id = ?
    ORDER BY title COLLATE NOCASE, id
    LIMIT ?
  `).all(household, MAX_RECIPES) as (Omit<RecipeBoxItem, 'tagList'>)[];

  return rows
    .map(row => ({
      ...row,
      mealType: normalizeMealType(row.mealType),
      notes: role === 'parent' ? row.notes : null,
      tagList: parseRecipeTags(row.tags)
    }))
    .filter(item => {
      if (mealType && item.mealType !== mealType) return false;
      if (tag && !item.tagList.includes(tag)) return false;
      if (query) {
        const haystack = `${item.title} ${item.ingredients} ${item.tags} ${item.source ?? ''}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}

export function saveMealToRecipeBox(
  db: Database.Database,
  actor: string,
  household: string,
  mealId: string,
  rawTags = ''
): string {
  const tags = normalizeRecipeTags(rawTags);
  const id = randomUUID();
  const now = new Date().toISOString();
  db.transaction(() => {
    authorize(db, actor, household, true);
    const meal = db.prepare(
      'SELECT title, meal_type, servings, ingredients, notes, source, recipe_url FROM meal WHERE id = ? AND household_id = ?'
    ).get(mealId, household) as {
      title: string;
      meal_type: string;
      servings: number | null;
      ingredients: string;
      notes: string | null;
      source: string | null;
      recipe_url: string | null;
    } | undefined;
    if (!meal) throw new Error('Meal not found');
    db.prepare(
      'INSERT INTO recipe_box_item (id, household_id, title, meal_type, servings, ingredients, notes, source, recipe_url, tags, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      household,
      meal.title,
      normalizeMealType(meal.meal_type),
      meal.servings,
      meal.ingredients,
      meal.notes,
      meal.source,
      meal.recipe_url,
      tags,
      actor,
      now,
      now
    );
  }).immediate();
  return id;
}

export function scheduleRecipe(
  db: Database.Database,
  actor: string,
  household: string,
  recipeId: string,
  options: { date: string; time?: string; mealType?: MealType | string; shared?: boolean; submissionKey?: string }
): string {
  occurrenceDates(options.date, options.date, [0]);
  const time = options.time?.trim() || null;
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Invalid meal time');
  const submissionKey = options.submissionKey?.trim() || null;
  const mealId = randomUUID();
  const now = new Date().toISOString();

  return db.transaction(() => {
    authorize(db, actor, household, true);
    if (submissionKey) {
      const existing = db.prepare('SELECT id FROM meal WHERE household_id = ? AND submission_key = ?').get(household, submissionKey) as { id: string } | undefined;
      if (existing) return existing.id;
    }
    const recipe = db.prepare(
      'SELECT title, meal_type, servings, ingredients, notes, source, recipe_url FROM recipe_box_item WHERE id = ? AND household_id = ?'
    ).get(recipeId, household) as {
      title: string;
      meal_type: string;
      servings: number | null;
      ingredients: string;
      notes: string | null;
      source: string | null;
      recipe_url: string | null;
    } | undefined;
    if (!recipe) throw new Error('Recipe not found');
    const mealType = options.mealType ? normalizeMealType(options.mealType) : normalizeMealType(recipe.meal_type);
    db.prepare(
      'INSERT INTO meal (id, household_id, title, meal_date, meal_type, meal_time, servings, ingredients, notes, source, recipe_url, recipe_details, submission_key, shared, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)'
    ).run(
      mealId,
      household,
      recipe.title,
      options.date,
      mealType,
      time,
      recipe.servings,
      recipe.ingredients,
      recipe.notes,
      recipe.source,
      recipe.recipe_url,
      submissionKey,
      Number(Boolean(options.shared)),
      now,
      now
    );
    return mealId;
  }).immediate();
}
