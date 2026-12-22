const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_TIMEZONE = 'America/Chicago';
const DAY_MS = 86_400_000;

function parseIsoUtc(isoDate: string): Date | null {
  if (!ISO_DATE.test(isoDate)) return null;
  const [year, month, day] = isoDate.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return parsed;
}

/** Formats an ISO calendar date (YYYY-MM-DD) as "Thursday, December 3, 2026". */
export function formatFullDate(isoDate: string): string {
  const parsed = parseIsoUtc(isoDate);
  if (!parsed) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(parsed);
}

/** Formats an ISO calendar date (YYYY-MM-DD) as "Dec 3, 2026". */
export function formatMediumDate(isoDate: string): string {
  const parsed = parseIsoUtc(isoDate);
  if (!parsed) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(parsed);
}

/** Formats an ISO calendar date (YYYY-MM-DD) as "Thursday, Dec 3". */
export function formatWeekdayDate(isoDate: string): string {
  const parsed = parseIsoUtc(isoDate);
  if (!parsed) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(parsed);
}

/** Formats an ISO calendar date (YYYY-MM-DD) as "Thu, Dec 3". */
export function formatShortDate(isoDate: string): string {
  const parsed = parseIsoUtc(isoDate);
  if (!parsed) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(parsed);
}

/** Formats an ISO calendar date (YYYY-MM-DD) as "Dec 3". */
export function formatMonthDay(isoDate: string): string {
  const parsed = parseIsoUtc(isoDate);
  if (!parsed) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(parsed);
}

/** Returns "Today", "Tomorrow", or "Yesterday" relative to household-local todayIso, or null otherwise. */
export function formatRelativeDayLabel(isoDate: string, todayIso: string): 'Today' | 'Tomorrow' | 'Yesterday' | null {
  const target = parseIsoUtc(isoDate);
  const today = parseIsoUtc(todayIso);
  if (!target || !today) return null;
  const diffDays = Math.round((target.getTime() - today.getTime()) / DAY_MS);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  return null;
}

/** Formats an ISO date range concisely: "Dec 3 – 9, 2026", "Nov 29 – Dec 5, 2026", or "Dec 28, 2026 – Jan 3, 2027". */
export function formatDateRange(startIso: string, endIso: string): string {
  const start = parseIsoUtc(startIso);
  const end = parseIsoUtc(endIso);
  if (!start || !end) return `${startIso} – ${endIso}`;
  if (start.getUTCFullYear() !== end.getUTCFullYear()) {
    return `${formatMediumDate(startIso)} – ${formatMediumDate(endIso)}`;
  }
  const year = start.getUTCFullYear();
  if (start.getUTCMonth() === end.getUTCMonth()) {
    return `${formatMonthDay(startIso)} – ${end.getUTCDate()}, ${year}`;
  }
  return `${formatMonthDay(startIso)} – ${formatMonthDay(endIso)}, ${year}`;
}

/** Formats a wall-clock time (e.g. "9:05 AM") in the household's IANA time zone. */
export function formatDisplayClock(now: Date, timezone: string): string {
  const formatInZone = (zone: string) =>
    new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: zone
    }).format(now);
  try {
    return formatInZone(timezone);
  } catch {
    return formatInZone(DEFAULT_TIMEZONE);
  }
}
