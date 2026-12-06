import { describe, expect, it } from 'vitest';
import { buttonClasses, cardClasses, noticeClasses, noticeRole } from '../src/lib/ui/styles';

describe('shared UI primitive style tokens (#175)', () => {
  it('maps notice tones to semantic ARIA roles and consistent palette classes', () => {
    expect(noticeRole('status')).toBe('status');
    expect(noticeRole('warning')).toBe('status');
    expect(noticeRole('alert')).toBe('alert');
    expect(noticeClasses('status')).toContain('bg-teal-50');
    expect(noticeClasses('warning')).toContain('bg-amber-50');
    expect(noticeClasses('alert')).toContain('bg-rose-50');
  });

  it('provides consistent card and button variants', () => {
    expect(cardClasses('default')).toContain('bg-white');
    expect(cardClasses('warm')).toContain('bg-amber-50');
    expect(cardClasses('subtle')).toContain('bg-teal-50');
    expect(buttonClasses('primary')).toContain('bg-teal-700');
    expect(buttonClasses('secondary')).toContain('border-teal-700');
    expect(buttonClasses('danger')).toContain('border-rose-700');
  });
});
