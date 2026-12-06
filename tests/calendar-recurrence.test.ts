import { describe, expect, it } from 'vitest';
import {
  eventOccurrenceDates,
  eventOccursOnDateInSchedule,
  hasEventRecurrenceOccurrence,
  recurrenceLabel
} from '../src/lib/calendar/recurrence';
import {
  eventAccentBorder,
  filterEventsByMember,
  memberColorMap
} from '../src/lib/calendar/presentation';

describe('calendar recurrence and multi-day expansion', () => {
  it('expands single-day and multi-day non-repeating events within a requested range', () => {
    expect(
      eventOccurrenceDates({ startDate: '2026-07-04', recurrence: 'none', weekdays: [] }, '2026-07-01', '2026-07-10')
    ).toEqual(['2026-07-04']);

    // Multi-day event Jul 2..Jul 5 clipped to Jul 1..Jul 4
    expect(
      eventOccurrenceDates(
        { startDate: '2026-07-02', spanEndDate: '2026-07-05', recurrence: 'none', weekdays: [] },
        '2026-07-01',
        '2026-07-04'
      )
    ).toEqual(['2026-07-02', '2026-07-03', '2026-07-04']);

    // Multi-day event starting before range and ending inside range
    expect(
      eventOccurrenceDates(
        { startDate: '2026-06-29', spanEndDate: '2026-07-02', recurrence: 'none', weekdays: [] },
        '2026-07-01',
        '2026-07-10'
      )
    ).toEqual(['2026-07-01', '2026-07-02']);

    expect(
      eventOccursOnDateInSchedule(
        { startDate: '2026-07-02', spanEndDate: '2026-07-05', recurrence: 'none', weekdays: [] },
        '2026-07-04'
      )
    ).toBe(true);
    expect(
      eventOccursOnDateInSchedule(
        { startDate: '2026-07-02', spanEndDate: '2026-07-05', recurrence: 'none', weekdays: [] },
        '2026-07-06'
      )
    ).toBe(false);
  });

  it('expands biweekly schedules anchored to the start week', () => {
    // 2026-04-01 is Wednesday (week 0). Mon/Wed in week 0 -> Apr 1 only (Mon Mar 30 < startDate).
    // Week 1 (Apr 5..11) skipped. Week 2 (Apr 12..18) -> Apr 13 (Mon), Apr 15 (Wed).
    const schedule = { startDate: '2026-04-01', recurrence: 'biweekly' as const, weekdays: [1, 3] };
    expect(eventOccurrenceDates(schedule, '2026-04-01', '2026-04-30')).toEqual([
      '2026-04-01',
      '2026-04-13',
      '2026-04-15',
      '2026-04-27',
      '2026-04-29'
    ]);

    // Biweekly schedule whose only matching weekday in the window falls on an odd week has zero occurrences
    expect(
      hasEventRecurrenceOccurrence({
        startDate: '2026-04-02', // Thursday of week 0
        endDate: '2026-04-10',   // Friday of week 1
        recurrence: 'biweekly',
        weekdays: [1]            // Monday: Apr 6 is in week 1 (odd), so skipped!
      })
    ).toBe(false);
  });

  it('expands monthly schedules and clamps end-of-month dates', () => {
    // Starts Jan 31, 2026 -> Feb 28, Mar 31, Apr 30
    expect(
      eventOccurrenceDates({ startDate: '2026-01-31', recurrence: 'monthly', weekdays: [] }, '2026-01-01', '2026-05-15')
    ).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);

    // Leap year Feb 29, 2028
    expect(
      eventOccurrenceDates({ startDate: '2028-01-31', recurrence: 'monthly', weekdays: [] }, '2028-02-01', '2028-03-31')
    ).toEqual(['2028-02-29', '2028-03-31']);

    // Respects endDate
    expect(
      eventOccurrenceDates(
        { startDate: '2026-01-15', endDate: '2026-03-10', recurrence: 'monthly', weekdays: [] },
        '2026-01-01',
        '2026-06-01'
      )
    ).toEqual(['2026-01-15', '2026-02-15']);
  });

  it('expands yearly schedules including leap-day birthdays', () => {
    // Leap day Feb 29, 2024 -> Feb 28 in 2025, Feb 28 in 2026, Feb 29 in 2028
    const schedule = { startDate: '2024-02-29', recurrence: 'yearly' as const, weekdays: [] };
    expect(eventOccurrenceDates(schedule, '2025-02-01', '2025-03-10')).toEqual(['2025-02-28']);
    expect(eventOccurrenceDates(schedule, '2028-02-01', '2028-03-10')).toEqual(['2028-02-29']);
    expect(eventOccursOnDateInSchedule(schedule, '2025-02-28')).toBe(true);
    expect(eventOccursOnDateInSchedule(schedule, '2028-02-28')).toBe(false);
    expect(eventOccursOnDateInSchedule(schedule, '2028-02-29')).toBe(true);
  });

  it('formats human-readable recurrence labels', () => {
    expect(recurrenceLabel('none', [])).toBe('');
    expect(recurrenceLabel('weekly', [1, 3])).toBe('Repeats weekly (Mon, Wed)');
    expect(recurrenceLabel('biweekly', [5])).toBe('Repeats every 2 weeks (Fri)');
    expect(recurrenceLabel('monthly', [])).toBe('Repeats monthly');
    expect(recurrenceLabel('yearly', [])).toBe('Repeats yearly');
  });
});

describe('member color-coding and filtering', () => {
  const members = [
    { id: 'm1', name: 'Alex' },
    { id: 'm2', name: 'Jordan' },
    { id: 'm3', name: 'Sam' }
  ];

  it('assigns deterministic distinct colors per member and accent border per event', () => {
    const colors = memberColorMap(members);
    expect(colors.size).toBe(3);
    expect(colors.get('m1')?.dot).not.toBe(colors.get('m2')?.dot);
    expect(colors.get('m2')?.dot).not.toBe(colors.get('m3')?.dot);
    expect(eventAccentBorder(['m2', 'm1'], colors)).toBe(colors.get('m2')?.border);
    expect(eventAccentBorder([], colors)).toContain('border-l-slate-300');
  });

  it('filters events by selected member id', () => {
    const events = [
      { id: 'e1', participants: ['m1'] },
      { id: 'e2', participants: ['m2', 'm3'] },
      { id: 'e3', participants: [] }
    ];
    expect(filterEventsByMember(events, null).map(e => e.id)).toEqual(['e1', 'e2', 'e3']);
    expect(filterEventsByMember(events, 'm2').map(e => e.id)).toEqual(['e2']);
    expect(filterEventsByMember(events, 'm1').map(e => e.id)).toEqual(['e1']);
  });
});
