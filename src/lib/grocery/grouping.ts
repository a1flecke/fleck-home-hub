export type GroceryGroupName = 'toBuy' | 'bought';

export const GROCERY_CATEGORIES = [
  'Produce',
  'Dairy & Eggs',
  'Meat & Seafood',
  'Bakery',
  'Pantry',
  'Frozen',
  'Beverages',
  'Household',
  'Other'
] as const;

export type GroceryCategory = (typeof GROCERY_CATEGORIES)[number];

const CATEGORY_SET = new Set<string>(GROCERY_CATEGORIES);

/** Returns a trimmed valid category, '' for uncategorized, or null if unrecognized. */
export function normalizeGroceryCategory(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return CATEGORY_SET.has(trimmed) ? trimmed : null;
}

type GroupableGrocery = { id: string; completed: boolean };

/**
 * Partitions the list for shopping. A pin keeps an item in the group where its edit
 * form is open, so a background refresh cannot move the form out from under the member.
 */
export function groupGroceryItems<T extends GroupableGrocery>(items: T[], pinned: Record<string, GroceryGroupName> = {}): { toBuy: T[]; bought: T[] } {
  const toBuy: T[] = [], bought: T[] = [];
  for (const item of items) {
    const group = pinned[item.id] ?? (item.completed ? 'bought' : 'toBuy');
    if (group === 'bought') bought.push(item);
    else toBuy.push(item);
  }
  return { toBuy, bought };
}

/**
 * Groups "To buy" items in store-walk order when at least one item has a category.
 * When no item has a category, returns a single flat section with an empty label.
 */
export function groupToBuyByCategory<T extends { category?: string }>(items: T[]): Array<{ category: string; label: string; items: T[] }> {
  if (!items.some(item => Boolean(item.category?.trim()))) {
    return [{ category: '', label: '', items }];
  }
  const buckets = new Map<string, T[]>();
  for (const category of GROCERY_CATEGORIES) buckets.set(category, []);
  for (const item of items) {
    const key = item.category?.trim();
    const target = key && buckets.has(key) ? key : 'Other';
    buckets.get(target)!.push(item);
  }
  return GROCERY_CATEGORIES
    .map(category => ({ category, label: category, items: buckets.get(category)! }))
    .filter(group => group.items.length > 0);
}
