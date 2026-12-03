import { describe, expect, it } from 'vitest';
import { formatDisplayClock, formatFullDate, formatShortDate } from '../src/lib/dates/format';

describe('date and display clock formatting (#174)', () => {
  it('formats ISO calendar dates into human-readable full and short labels', () => {
    expect(formatFullDate('2026-12-03')).toBe('Thursday, December 3, 2026');
    expect(formatShortDate('2026-12-03')).toBe('Thu, Dec 3');
    expect(formatFullDate('not-a-date')).toBe('not-a-date');
    expect(formatShortDate('not-a-date')).toBe('not-a-date');
  });

  it('formats the live display clock in the household timezone', () => {
    const instant = new Date('2026-12-03T15:05:00.000Z');
    expect(formatDisplayClock(instant, 'America/Chicago')).toBe('9:05 AM');
    expect(formatDisplayClock(instant, 'America/New_York')).toBe('10:05 AM');
    expect(formatDisplayClock(instant, 'Invalid/Zone')).toBe('9:05 AM');
  });
});
