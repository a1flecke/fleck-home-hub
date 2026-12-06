export const mealTypes = ['breakfast', 'lunch', 'dinner', 'snack', 'prep'] as const;
export type MealType = (typeof mealTypes)[number];

export const mealTypeLabels: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
  prep: 'Prep'
};

export const mealTypeOrder: Record<MealType, number> = {
  breakfast: 0,
  lunch: 1,
  dinner: 2,
  snack: 3,
  prep: 4
};

export function isMealType(value: string): value is MealType {
  return (mealTypes as readonly string[]).includes(value);
}

export function normalizeMealType(raw: string | undefined | null): MealType {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (!trimmed) return 'dinner';
  if (!isMealType(trimmed)) throw new Error('Invalid meal type');
  return trimmed;
}

const MAX_RECIPE_TAGS = 10;
const MAX_TAG_LENGTH = 30;

export function normalizeRecipeTags(raw: string | undefined | null): string {
  if (!raw) return '';
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const part of raw.split(',')) {
    const tag = part.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, MAX_TAG_LENGTH);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    normalized.push(tag);
    if (normalized.length >= MAX_RECIPE_TAGS) break;
  }
  return normalized.join(', ');
}

export function parseRecipeTags(tags: string): string[] {
  if (!tags.trim()) return [];
  return tags.split(',').map(part => part.trim()).filter(Boolean);
}
