import { describe, expect, it } from 'vitest';
import {
  mealTypeLabels,
  mealTypes,
  normalizeMealType,
  normalizeRecipeTags,
  parseRecipeTags
} from '../src/lib/meals/meal-types';

describe('meal types and recipe tags', () => {
  it('defaults empty meal types to dinner and rejects unknown values', () => {
    expect(normalizeMealType(undefined)).toBe('dinner');
    expect(normalizeMealType('')).toBe('dinner');
    expect(normalizeMealType('  ')).toBe('dinner');
    for (const type of mealTypes) {
      expect(normalizeMealType(type)).toBe(type);
      expect(mealTypeLabels[type]).toBeTruthy();
    }
    expect(() => normalizeMealType('brunch')).toThrow('Invalid meal type');
  });

  it('normalizes, deduplicates, and parses recipe tags', () => {
    expect(normalizeRecipeTags('  Quick, Kid-Friendly, quick, , Grilling  ')).toBe('quick, kid-friendly, grilling');
    expect(parseRecipeTags('quick, kid-friendly, grilling')).toEqual(['quick', 'kid-friendly', 'grilling']);
    expect(parseRecipeTags('')).toEqual([]);
    expect(normalizeRecipeTags('a, b, c, d, e, f, g, h, i, j, k, l')).toBe('a, b, c, d, e, f, g, h, i, j');
  });
});
