import { describe, expect, it } from 'vitest';
import {
  formatDateRange,
  formatDisplayClock,
  formatFullDate,
  formatMediumDate,
  formatMonthDay,
  formatRelativeDayLabel,
  formatShortDate,
  formatWeekdayDate
} from '../src/lib/dates/format';

describe('date and display clock formatting (#174)', () => {
  it('formats ISO calendar dates into human-readable full, medium, weekday, short, and month-day labels', () => {
    expect(formatFullDate('2026-12-03')).toBe('Thursday, December 3, 2026');
    expect(formatMediumDate('2026-12-03')).toBe('Dec 3, 2026');
    expect(formatWeekdayDate('2026-12-03')).toBe('Thursday, Dec 3');
    expect(formatShortDate('2026-12-03')).toBe('Thu, Dec 3');
    expect(formatMonthDay('2026-12-03')).toBe('Dec 3');

    expect(formatFullDate('not-a-date')).toBe('not-a-date');
    expect(formatMediumDate('not-a-date')).toBe('not-a-date');
    expect(formatWeekdayDate('not-a-date')).toBe('not-a-date');
    expect(formatShortDate('not-a-date')).toBe('not-a-date');
    expect(formatMonthDay('not-a-date')).toBe('not-a-date');
  });

  it('computes relative day orientation labels around household-local today', () => {
    expect(formatRelativeDayLabel('2026-12-03', '2026-12-03')).toBe('Today');
    expect(formatRelativeDayLabel('2026-12-04', '2026-12-03')).toBe('Tomorrow');
    expect(formatRelativeDayLabel('2026-12-02', '2026-12-03')).toBe('Yesterday');
    expect(formatRelativeDayLabel('2026-12-05', '2026-12-03')).toBeNull();
    expect(formatRelativeDayLabel('2027-01-01', '2026-12-31')).toBe('Tomorrow');
    expect(formatRelativeDayLabel('invalid', '2026-12-03')).toBeNull();
    expect(formatRelativeDayLabel('2026-12-03', 'invalid')).toBeNull();
  });

  it('formats same-month, cross-month, and cross-year ISO date ranges concisely', () => {
    expect(formatDateRange('2026-12-03', '2026-12-09')).toBe('Dec 3 – 9, 2026');
    expect(formatDateRange('2026-11-29', '2026-12-05')).toBe('Nov 29 – Dec 5, 2026');
    expect(formatDateRange('2026-12-28', '2027-01-03')).toBe('Dec 28, 2026 – Jan 3, 2027');
    expect(formatDateRange('bad', '2026-12-09')).toBe('bad – 2026-12-09');
  });

  it('formats the live display clock in the household timezone', () => {
    const instant = new Date('2026-12-03T15:05:00.000Z');
    expect(formatDisplayClock(instant, 'America/Chicago')).toBe('9:05 AM');
    expect(formatDisplayClock(instant, 'America/New_York')).toBe('10:05 AM');
    expect(formatDisplayClock(instant, 'Invalid/Zone')).toBe('9:05 AM');
  });
});

