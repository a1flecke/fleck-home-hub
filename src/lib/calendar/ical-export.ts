import { addCalendarDays } from './dates';
import type { EventRecurrence } from './recurrence';

export type IcsExportEvent = {
  id: string;
  title: string;
  startDate: string;
  spanEndDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
  recurrence: EventRecurrence;
  weekdays: readonly number[];
  location: string | null;
  description: string | null;
  exceptions: readonly string[];
};

const icsWeekdays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll('\r\n', '\n')
    .replaceAll('\r', '\n')
    .replaceAll('\n', '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,');
}

function foldLine(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let currentBytes = 0;
  for (const char of line) {
    const charBytes = new TextEncoder().encode(char).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (currentBytes + charBytes > limit && current.length > 0) {
      parts.push(current);
      current = char;
      currentBytes = charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  if (current) parts.push(current);
  return parts.join('\r\n ');
}

function compactDate(isoDate: string): string {
  return isoDate.replaceAll('-', '');
}

function compactTime(hhmm: string): string {
  return `${hhmm.replace(':', '')}00`;
}

function formatUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;
}

function buildRrule(event: IcsExportEvent): string | null {
  if (event.recurrence === 'none') return null;
  const parts: string[] = [];
  if (event.recurrence === 'weekly' || event.recurrence === 'biweekly') {
    parts.push('FREQ=WEEKLY');
    if (event.recurrence === 'biweekly') parts.push('INTERVAL=2');
    const byday = [...new Set(event.weekdays)]
      .filter(d => d >= 0 && d <= 6)
      .sort((a, b) => a - b)
      .map(d => icsWeekdays[d]);
    if (byday.length) parts.push(`BYDAY=${byday.join(',')}`);
  } else if (event.recurrence === 'monthly') {
    parts.push('FREQ=MONTHLY');
  } else if (event.recurrence === 'yearly') {
    parts.push('FREQ=YEARLY');
  }
  if (event.endDate) {
    parts.push(event.allDay ? `UNTIL=${compactDate(event.endDate)}` : `UNTIL=${compactDate(event.endDate)}T235959`);
  }
  return parts.join(';');
}

export function renderIcsCalendar(input: {
  calendarName: string;
  timezone: string;
  events: readonly IcsExportEvent[];
  generatedAt?: Date;
}): string {
  const stamp = formatUtcTimestamp(input.generatedAt ?? new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fleck Home Hub//Family Calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(input.calendarName)}`,
    `X-WR-TIMEZONE:${escapeIcsText(input.timezone)}`
  ];

  for (const event of input.events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${event.id}@fleck-home-hub`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`SUMMARY:${escapeIcsText(event.title)}`);

    if (event.allDay) {
      const endInclusive = event.spanEndDate && event.spanEndDate > event.startDate ? event.spanEndDate : event.startDate;
      lines.push(`DTSTART;VALUE=DATE:${compactDate(event.startDate)}`);
      lines.push(`DTEND;VALUE=DATE:${compactDate(addCalendarDays(endInclusive, 1))}`);
    } else if (event.startTime && event.endTime) {
      lines.push(`DTSTART;TZID=${input.timezone}:${compactDate(event.startDate)}T${compactTime(event.startTime)}`);
      lines.push(`DTEND;TZID=${input.timezone}:${compactDate(event.startDate)}T${compactTime(event.endTime)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(event.startDate)}`);
      lines.push(`DTEND;VALUE=DATE:${compactDate(addCalendarDays(event.startDate, 1))}`);
    }

    const rrule = buildRrule(event);
    if (rrule) lines.push(`RRULE:${rrule}`);

    for (const exdate of [...event.exceptions].sort()) {
      if (event.allDay || !event.startTime) {
        lines.push(`EXDATE;VALUE=DATE:${compactDate(exdate)}`);
      } else {
        lines.push(`EXDATE;TZID=${input.timezone}:${compactDate(exdate)}T${compactTime(event.startTime)}`);
      }
    }

    if (event.location) lines.push(`LOCATION:${escapeIcsText(event.location)}`);
    if (event.description) lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return `${lines.map(foldLine).join('\r\n')}\r\n`;
}
