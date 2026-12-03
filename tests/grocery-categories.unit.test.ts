import { describe, expect, it } from 'vitest';
import { GROCERY_CATEGORIES, groupToBuyByCategory, normalizeGroceryCategory } from '../src/lib/grocery/grouping';
import { groceryAddDraftExists, groceryDraftIsDirty, parseGroceryItems } from '../src/lib/grocery/live-update';

describe('grocery aisle categories and grouping (#173)', () => {
  it('validates and normalizes known grocery categories', () => {
    expect(GROCERY_CATEGORIES).toContain('Produce');
    expect(GROCERY_CATEGORIES).toContain('Dairy & Eggs');
    expect(normalizeGroceryCategory('')).toBe('');
    expect(normalizeGroceryCategory('  Produce  ')).toBe('Produce');
    expect(normalizeGroceryCategory('Unknown aisle')).toBeNull();
  });

  it('returns a single ungrouped section when no items have categories', () => {
    const items = [
      { id: '1', name: 'Apples', category: '' },
      { id: '2', name: 'Milk', category: '' }
    ];
    expect(groupToBuyByCategory(items)).toEqual([
      { category: '', label: '', items }
    ]);
  });

  it('groups categorized items in store-walk order and places uncategorized items last', () => {
    const items = [
      { id: '1', name: 'Soap', category: '' },
      { id: '2', name: 'Milk', category: 'Dairy & Eggs' },
      { id: '3', name: 'Spinach', category: 'Produce' },
      { id: '4', name: 'Apples', category: 'Produce' }
    ];
    const groups = groupToBuyByCategory(items);
    expect(groups.map(group => group.label)).toEqual(['Produce', 'Dairy & Eggs', 'Other']);
    expect(groups[0].items.map(item => item.name)).toEqual(['Spinach', 'Apples']);
    expect(groups[1].items.map(item => item.name)).toEqual(['Milk']);
    expect(groups[2].items.map(item => item.name)).toEqual(['Soap']);
  });

  it('tracks category changes in live-update draft helpers and JSON parsing', () => {
    expect(groceryDraftIsDirty({ name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs' }, { name: 'Milk', quantity: '1', unit: 'gal', category: '' })).toBe(true);
    expect(groceryDraftIsDirty({ name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs' }, { name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs' })).toBe(false);
    expect(groceryAddDraftExists({ name: '', quantity: '', unit: '', category: 'Produce', allowDuplicate: false })).toBe(true);

    const parsed = parseGroceryItems({
      items: [{ id: '1', name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs', completed: false, version: 1 }]
    });
    expect(parsed).toEqual([{ id: '1', name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs', completed: false, version: 1 }]);
  });
});
