import { dayMs, eachCalendarDate, formatCalendarDate, parseCalendarDate } from './dates';

export const eventRecurrences = ['none', 'weekly', 'biweekly', 'monthly', 'yearly'] as const;
export type EventRecurrence = (typeof eventRecurrences)[number];

export type EventSchedule = {
  startDate: string;
  endDate?: string | null;
  spanEndDate?: string | null;
  recurrence: EventRecurrence;
  weekdays: readonly number[];
};

const shortWeekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function isEventRecurrence(value: string): value is EventRecurrence {
  return (eventRecurrences as readonly string[]).includes(value);
}

export function normalizeEventRecurrence(
  recurrence: string | undefined | null,
  weekdays: readonly number[] | undefined
): EventRecurrence {
  const trimmed = (recurrence ?? '').trim();
  if (!trimmed) return weekdays?.length ? 'weekly' : 'none';
  if (!isEventRecurrence(trimmed)) throw new Error('Invalid event recurrence');
  if (trimmed === 'none' && weekdays?.length) return 'weekly';
  return trimmed;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function formatYmd(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseYmd(date: string): { year: number; month: number; day: number } {
  parseCalendarDate(date);
  return {
    year: Number(date.slice(0, 4)),
    month: Number(date.slice(5, 7)),
    day: Number(date.slice(8, 10))
  };
}

function sundayWeekStart(date: string): number {
  const ms = parseCalendarDate(date);
  return ms - new Date(ms).getUTCDay() * dayMs;
}

function matchesBiweeklyWeek(startDate: string, candidateDate: string): boolean {
  const diffWeeks = Math.floor((parseCalendarDate(candidateDate) - sundayWeekStart(startDate)) / (7 * dayMs));
  return diffWeeks >= 0 && diffWeeks % 2 === 0;
}

function normalizeWeekdays(weekdays: readonly number[]): Set<number> {
  const valid = new Set<number>();
  for (const day of weekdays) {
    if (!Number.isInteger(day) || day < 0 || day > 6) throw new Error('Invalid weekday');
    valid.add(day);
  }
  return valid;
}

export function eventOccurrenceDates(schedule: EventSchedule, from: string, through: string): string[] {
  const fromMs = parseCalendarDate(from);
  const throughMs = parseCalendarDate(through);
  if (throughMs < fromMs || throughMs - fromMs > 400 * dayMs) throw new Error('Invalid calendar range');

  const startDate = schedule.startDate;
  parseCalendarDate(startDate);
  if (schedule.endDate) parseCalendarDate(schedule.endDate);
  if (schedule.spanEndDate) parseCalendarDate(schedule.spanEndDate);

  if (schedule.recurrence === 'none') {
    const spanEnd = schedule.spanEndDate || startDate;
    const rangeStart = from > startDate ? from : startDate;
    const rangeEnd = through < spanEnd ? through : spanEnd;
    if (rangeStart > rangeEnd) return [];
    return eachCalendarDate(rangeStart, rangeEnd);
  }

  const effectiveStart = from > startDate ? from : startDate;
  const effectiveEnd = schedule.endDate && schedule.endDate < through ? schedule.endDate : through;
  if (effectiveStart > effectiveEnd) return [];

  if (schedule.recurrence === 'weekly' || schedule.recurrence === 'biweekly') {
    const allowed = normalizeWeekdays(schedule.weekdays);
    if (!allowed.size) return [];
    const results: string[] = [];
    const startMs = parseCalendarDate(effectiveStart);
    const endMs = parseCalendarDate(effectiveEnd);
    for (let ms = startMs; ms <= endMs; ms += dayMs) {
      if (!allowed.has(new Date(ms).getUTCDay())) continue;
      const iso = formatCalendarDate(ms);
      if (schedule.recurrence === 'biweekly' && !matchesBiweeklyWeek(startDate, iso)) continue;
      results.push(iso);
    }
    return results;
  }

  const anchor = parseYmd(startDate);
  const startParts = parseYmd(effectiveStart);
  const endParts = parseYmd(effectiveEnd);
  const results: string[] = [];

  if (schedule.recurrence === 'monthly') {
    let year = startParts.year;
    let month = startParts.month;
    while (year < endParts.year || (year === endParts.year && month <= endParts.month)) {
      const day = Math.min(anchor.day, daysInMonth(year, month));
      const iso = formatYmd(year, month, day);
      if (iso >= effectiveStart && iso <= effectiveEnd) results.push(iso);
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return results;
  }

  // yearly
  for (let year = Math.max(anchor.year, startParts.year); year <= endParts.year; year += 1) {
    const day = Math.min(anchor.day, daysInMonth(year, anchor.month));
    const iso = formatYmd(year, anchor.month, day);
    if (iso >= effectiveStart && iso <= effectiveEnd) results.push(iso);
  }
  return results;
}

export function eventOccursOnDateInSchedule(schedule: EventSchedule, date: string): boolean {
  return eventOccurrenceDates(schedule, date, date).length > 0;
}

export function hasEventRecurrenceOccurrence(schedule: EventSchedule): boolean {
  if (schedule.recurrence === 'none') return true;
  if (schedule.endDate && schedule.endDate < schedule.startDate) return false;
  if (schedule.recurrence === 'monthly' || schedule.recurrence === 'yearly') {
    return eventOccursOnDateInSchedule(schedule, schedule.startDate);
  }
  // weekly or biweekly: every valid pattern repeats within 14 days
  const probeEndMs = parseCalendarDate(schedule.startDate) + 13 * dayMs;
  const probeEndIso = formatCalendarDate(probeEndMs);
  const boundedEnd = schedule.endDate && schedule.endDate < probeEndIso ? schedule.endDate : probeEndIso;
  return eventOccurrenceDates(schedule, schedule.startDate, boundedEnd).length > 0;
}

export function recurrenceLabel(recurrence: EventRecurrence, weekdays: readonly number[]): string {
  if (recurrence === 'none') return '';
  if (recurrence === 'monthly') return 'Repeats monthly';
  if (recurrence === 'yearly') return 'Repeats yearly';
  const sorted = [...new Set(weekdays)].filter(day => day >= 0 && day <= 6).sort((a, b) => a - b);
  const daysText = sorted.length ? ` (${sorted.map(day => shortWeekdayNames[day]).join(', ')})` : '';
  return recurrence === 'biweekly' ? `Repeats every 2 weeks${daysText}` : `Repeats weekly${daysText}`;
}
