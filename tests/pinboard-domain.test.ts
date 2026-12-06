import { describe, expect, it } from 'vitest';
import {
  normalizePinCategory,
  normalizePinVisibility,
  pinCategories,
  pinCategoryLabels,
  pinVisibilities
} from '../src/lib/pinboard/domain';

describe('pinboard domain helpers', () => {
  it('validates and defaults pin categories', () => {
    expect(normalizePinCategory(undefined)).toBe('general');
    expect(normalizePinCategory('')).toBe('general');
    for (const cat of pinCategories) {
      expect(normalizePinCategory(cat)).toBe(cat);
      expect(pinCategoryLabels[cat]).toBeTruthy();
    }
    expect(() => normalizePinCategory('secrets')).toThrow('Invalid pin category');
  });

  it('validates and defaults pin visibility', () => {
    expect(normalizePinVisibility(undefined)).toBe('family');
    expect(normalizePinVisibility('')).toBe('family');
    for (const vis of pinVisibilities) {
      expect(normalizePinVisibility(vis)).toBe(vis);
    }
    expect(() => normalizePinVisibility('public')).toThrow('Invalid pin visibility');
  });
});
