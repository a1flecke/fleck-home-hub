const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_TIMEZONE = 'America/Chicago';

function parseIsoUtc(isoDate: string): Date | null {
  if (!ISO_DATE.test(isoDate)) return null;
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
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
