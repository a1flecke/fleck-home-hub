import { eachCalendarDate, parseCalendarDate } from './dates';

export type CalendarOccurrence = {
  id: string;
  title: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  allDay: boolean;
};

export type CalendarDay<T extends CalendarOccurrence = CalendarOccurrence> = { date: string; events: T[] };
export type MonthCell<T extends CalendarOccurrence = CalendarOccurrence> = { date: string; day: number; events: T[]; hiddenCount: number };

export const monthPreviewLimit = 3;

export type MemberColor = {
  badge: string;
  dot: string;
  border: string;
  activeChip: string;
};

const memberPalette: readonly MemberColor[] = [
  {
    badge: 'bg-teal-100 text-teal-900 border border-teal-300',
    dot: 'bg-teal-600',
    border: 'border-l-4 border-l-teal-600',
    activeChip: 'bg-teal-700 text-white border-teal-700'
  },
  {
    badge: 'bg-indigo-100 text-indigo-900 border border-indigo-300',
    dot: 'bg-indigo-600',
    border: 'border-l-4 border-l-indigo-600',
    activeChip: 'bg-indigo-700 text-white border-indigo-700'
  },
  {
    badge: 'bg-amber-100 text-amber-950 border border-amber-300',
    dot: 'bg-amber-500',
    border: 'border-l-4 border-l-amber-500',
    activeChip: 'bg-amber-700 text-white border-amber-700'
  },
  {
    badge: 'bg-rose-100 text-rose-900 border border-rose-300',
    dot: 'bg-rose-600',
    border: 'border-l-4 border-l-rose-600',
    activeChip: 'bg-rose-700 text-white border-rose-700'
  },
  {
    badge: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    dot: 'bg-emerald-600',
    border: 'border-l-4 border-l-emerald-600',
    activeChip: 'bg-emerald-700 text-white border-emerald-700'
  },
  {
    badge: 'bg-violet-100 text-violet-900 border border-violet-300',
    dot: 'bg-violet-600',
    border: 'border-l-4 border-l-violet-600',
    activeChip: 'bg-violet-700 text-white border-violet-700'
  }
];

export function memberColorMap(members: readonly { id: string }[]): Map<string, MemberColor> {
  const map = new Map<string, MemberColor>();
  members.forEach((member, index) => {
    map.set(member.id, memberPalette[index % memberPalette.length]);
  });
  return map;
}

export function eventAccentBorder(participants: readonly string[], colors: ReadonlyMap<string, MemberColor>): string {
  for (const id of participants) {
    const color = colors.get(id);
    if (color) return color.border;
  }
  return 'border-l-4 border-l-slate-300';
}

export function filterEventsByMember<T extends { participants: readonly string[] }>(
  events: readonly T[],
  memberId: string | null
): T[] {
  if (!memberId) return [...events];
  return events.filter(event => event.participants.includes(memberId));
}

export function eventTimeLabel(event: CalendarOccurrence): string {
  return event.allDay ? 'All day' : `${event.startTime ?? ''}–${event.endTime ?? ''}`;
}

function compareOccurrences(a: CalendarOccurrence, b: CalendarOccurrence) {
  return a.date.localeCompare(b.date)
    || Number(b.allDay) - Number(a.allDay)
    || (a.startTime ?? '').localeCompare(b.startTime ?? '')
    || a.title.localeCompare(b.title)
    || a.id.localeCompare(b.id);
}

export function sortOccurrences<T extends CalendarOccurrence>(events: readonly T[]): T[] {
  return [...events].sort(compareOccurrences);
}

export function groupByDate<T extends CalendarOccurrence>(from: string, through: string, events: readonly T[]): CalendarDay<T>[] {
  const groups = new Map<string, T[]>();
  for (const date of eachCalendarDate(from, through)) groups.set(date, []);
  for (const event of events) groups.get(event.date)?.push(event);
  return [...groups].map(([date, items]) => ({ date, events: sortOccurrences(items) }));
}

export function monthGrid<T extends CalendarOccurrence>(from: string, through: string, events: readonly T[], previewLimit = monthPreviewLimit): (MonthCell<T> | null)[][] {
  const groups = new Map(groupByDate(from, through, events).map(group => [group.date, group.events]));
  const dates = eachCalendarDate(from, through);
  const cells: (MonthCell<T> | null)[] = Array.from({ length: new Date(parseCalendarDate(dates[0])).getUTCDay() }, () => null);
  for (const date of dates) {
    const dayEvents = groups.get(date) ?? [];
    cells.push({ date, day: Number(date.slice(8, 10)), events: dayEvents, hiddenCount: Math.max(0, dayEvents.length - previewLimit) });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
}
