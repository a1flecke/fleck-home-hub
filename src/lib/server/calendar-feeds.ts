import type Database from 'better-sqlite3';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { renderIcsCalendar, type IcsExportEvent } from '../calendar/ical-export';
import { validateExternalFeedUrl } from '../calendar/feed-url';
import {
  findDuplicateMatch,
  parseIcsCalendar,
  type ExistingCalendarEvent
} from '../calendar/ics';
import type { EventRecurrence } from '../calendar/recurrence';

const MAX_ACTIVE_FEED_TOKENS = 10;
const MAX_EXTERNAL_FEEDS = 10;
const MAX_FEED_LABEL_LENGTH = 80;
const MAX_EXTERNAL_ICS_BYTES = 512 * 1024;
const EXTERNAL_FETCH_TIMEOUT_MS = 8000;
const LAST_ACCESSED_THROTTLE_MS = 5 * 60 * 1000;

export type CalendarFeedTokenSummary = {
  id: string;
  label: string;
  createdAt: string;
  revokedAt: string | null;
  lastAccessedAt: string | null;
};

export type ExternalFeedSummary = {
  id: string;
  name: string;
  url: string;
  createdAt: string;
  lastSyncedAt: string | null;
  lastError: string | null;
};

export type FeedFetcher = (url: string, init?: RequestInit) => Promise<Response>;

const digest = (value: string) => createHash('sha256').update(value).digest('hex');

function requireParent(db: Database.Database, actor: string, household: string): void {
  const row = db.prepare("SELECT 1 FROM active_membership WHERE user_id = ? AND household_id = ? AND role = 'parent'").get(actor, household);
  if (!row) throw new Error('Not authorized');
}

function cleanLabel(raw: string): string {
  const value = raw.trim();
  if (!value || value.length > MAX_FEED_LABEL_LENGTH || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(value)) {
    throw new Error('Enter a valid name (1–80 characters)');
  }
  return value;
}

export function createCalendarFeedToken(
  db: Database.Database,
  actor: string,
  household: string,
  label: string
): { id: string; label: string; token: string; createdAt: string } {
  const cleaned = cleanLabel(label);
  const token = randomBytes(32).toString('base64url');
  const id = randomUUID();
  const now = new Date().toISOString();
  db.transaction(() => {
    requireParent(db, actor, household);
    const activeCount = (db.prepare('SELECT COUNT(*) AS total FROM calendar_feed_token WHERE household_id = ? AND revoked_at IS NULL').get(household) as { total: number }).total;
    if (activeCount >= MAX_ACTIVE_FEED_TOKENS) {
      throw new Error('Too many active calendar feed links. Revoke an unused link first.');
    }
    db.prepare(
      'INSERT INTO calendar_feed_token (id, household_id, label, token_hash, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, household, cleaned, digest(token), actor, now);
  }).immediate();
  return { id, label: cleaned, token, createdAt: now };
}

export function listCalendarFeedTokens(db: Database.Database, actor: string, household: string): CalendarFeedTokenSummary[] {
  requireParent(db, actor, household);
  return db.prepare(`
    SELECT id, label, created_at AS createdAt, revoked_at AS revokedAt, last_accessed_at AS lastAccessedAt
    FROM calendar_feed_token
    WHERE household_id = ?
    ORDER BY revoked_at IS NOT NULL, created_at DESC
    LIMIT 30
  `).all(household) as CalendarFeedTokenSummary[];
}

export function revokeCalendarFeedToken(db: Database.Database, actor: string, household: string, id: string): void {
  const tokenId = id.trim();
  if (!tokenId) throw new Error('Feed link not found');
  const now = new Date().toISOString();
  db.transaction(() => {
    requireParent(db, actor, household);
    const updated = db.prepare(
      'UPDATE calendar_feed_token SET revoked_at = ? WHERE id = ? AND household_id = ? AND revoked_at IS NULL'
    ).run(now, tokenId, household);
    if (!updated.changes) throw new Error('Feed link not found');
  }).immediate();
}

type FeedEventRow = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  start_date: string;
  end_date: string | null;
  span_end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  all_day: number;
  recurrence: EventRecurrence;
  weekdays: string | null;
};

/**
 * Exports a household's active calendar events as an RFC 5545 iCal feed using a revocable bearer
 * token. Returns null when the token is unknown, revoked, or its creating parent is disabled.
 */
export function exportCalendarIcsByToken(db: Database.Database, token: string): string | null {
  const trimmed = token.trim();
  if (trimmed.length < 24 || trimmed.length > 128) return null;

  const matched = db.prepare(`
    SELECT t.id AS tokenId, t.household_id AS householdId, t.last_accessed_at AS lastAccessedAt, h.name AS householdName
    FROM calendar_feed_token t
    JOIN active_membership m ON m.user_id = t.created_by AND m.household_id = t.household_id AND m.role = 'parent'
    JOIN household h ON h.id = t.household_id
    WHERE t.token_hash = ? AND t.revoked_at IS NULL
  `).get(digest(trimmed)) as { tokenId: string; householdId: string; lastAccessedAt: string | null; householdName: string } | undefined;

  if (!matched) return null;

  const settings = db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(matched.householdId) as { timezone: string } | undefined;
  const timezone = settings?.timezone ?? 'America/Chicago';

  const rows = db.prepare(`
    SELECT id, title, description, location, start_date, end_date, span_end_date, start_time, end_time, all_day, recurrence, weekdays
    FROM calendar_event
    WHERE household_id = ? AND cancelled = 0
    ORDER BY start_date, title, id
  `).all(matched.householdId) as FeedEventRow[];

  const exceptionsByEvent = new Map<string, string[]>();
  if (rows.length) {
    const exRows = db.prepare(`
      SELECT ex.event_id, ex.occurrence_date
      FROM calendar_exception ex
      JOIN calendar_event e ON e.id = ex.event_id
      WHERE e.household_id = ? AND e.cancelled = 0
    `).all(matched.householdId) as { event_id: string; occurrence_date: string }[];
    for (const ex of exRows) {
      let list = exceptionsByEvent.get(ex.event_id);
      if (!list) { list = []; exceptionsByEvent.set(ex.event_id, list); }
      list.push(ex.occurrence_date);
    }
  }

  const events: IcsExportEvent[] = rows.map(row => {
    const weekdays = row.weekdays ? JSON.parse(row.weekdays) as number[] : [];
    const recurrence: EventRecurrence = row.recurrence && row.recurrence !== 'none'
      ? row.recurrence
      : weekdays.length ? 'weekly' : 'none';
    return {
      id: row.id,
      title: row.title,
      startDate: row.start_date,
      spanEndDate: row.span_end_date,
      endDate: row.end_date,
      startTime: row.start_time,
      endTime: row.end_time,
      allDay: Boolean(row.all_day),
      recurrence,
      weekdays,
      location: row.location,
      description: row.description,
      exceptions: exceptionsByEvent.get(row.id) ?? []
    };
  });

  const nowMs = Date.now();
  const lastMs = matched.lastAccessedAt ? Date.parse(matched.lastAccessedAt) : 0;
  if (!Number.isFinite(lastMs) || nowMs - lastMs >= LAST_ACCESSED_THROTTLE_MS) {
    try {
      db.prepare('UPDATE calendar_feed_token SET last_accessed_at = ? WHERE id = ? AND revoked_at IS NULL')
        .run(new Date(nowMs).toISOString(), matched.tokenId);
    } catch { /* best-effort telemetry */ }
  }

  return renderIcsCalendar({
    calendarName: `${matched.householdName} Calendar`,
    timezone,
    events
  });
}

export function addExternalFeed(
  db: Database.Database,
  actor: string,
  household: string,
  name: string,
  rawUrl: string
): string {
  const cleanedName = cleanLabel(name);
  const url = validateExternalFeedUrl(rawUrl);
  const id = randomUUID();
  const now = new Date().toISOString();
  db.transaction(() => {
    requireParent(db, actor, household);
    const total = (db.prepare('SELECT COUNT(*) AS total FROM calendar_external_feed WHERE household_id = ?').get(household) as { total: number }).total;
    if (total >= MAX_EXTERNAL_FEEDS) {
      throw new Error('Maximum of 10 external calendar feeds reached.');
    }
    db.prepare(
      'INSERT INTO calendar_external_feed (id, household_id, name, url, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, household, cleanedName, url, actor, now);
  }).immediate();
  return id;
}

export function listExternalFeeds(db: Database.Database, actor: string, household: string): ExternalFeedSummary[] {
  requireParent(db, actor, household);
  return db.prepare(`
    SELECT id, name, url, created_at AS createdAt, last_synced_at AS lastSyncedAt, last_error AS lastError
    FROM calendar_external_feed
    WHERE household_id = ?
    ORDER BY name COLLATE NOCASE, id
  `).all(household) as ExternalFeedSummary[];
}

export function removeExternalFeed(db: Database.Database, actor: string, household: string, id: string): void {
  const feedId = id.trim();
  if (!feedId) throw new Error('External feed not found');
  db.transaction(() => {
    requireParent(db, actor, household);
    const deleted = db.prepare('DELETE FROM calendar_external_feed WHERE id = ? AND household_id = ?').run(feedId, household);
    if (!deleted.changes) throw new Error('External feed not found');
  }).immediate();
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new Error('External calendar file is too large (max 512 KB)');
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > maxBytes) {
    throw new Error('External calendar file is too large (max 512 KB)');
  }
  return new TextDecoder('utf-8').decode(buffer);
}

/**
 * Pulls an external read-only .ics feed, parses supported events via parseIcsCalendar,
 * deduplicates against existing household events, and imports new events with provenance.
 */
export async function syncExternalFeed(
  db: Database.Database,
  actor: string,
  household: string,
  feedId: string,
  fetcher: FeedFetcher = fetch
): Promise<{ added: number; skipped: number }> {
  requireParent(db, actor, household);
  const feed = db.prepare('SELECT id, name, url FROM calendar_external_feed WHERE id = ? AND household_id = ?')
    .get(feedId, household) as { id: string; name: string; url: string } | undefined;
  if (!feed) throw new Error('External feed not found');

  const safeUrl = validateExternalFeedUrl(feed.url);
  const settings = db.prepare('SELECT timezone FROM household_settings WHERE household_id = ?').get(household) as { timezone: string } | undefined;
  const timezone = settings?.timezone ?? 'America/Chicago';

  let rawIcs: string;
  try {
    const response = await fetcher(safeUrl, {
      method: 'GET',
      headers: { Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.1' },
      redirect: 'follow',
      signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS)
    });
    if (!response.ok) {
      throw new Error(`Feed server returned HTTP ${response.status}`);
    }
    rawIcs = await readBoundedText(response, MAX_EXTERNAL_ICS_BYTES);
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : 'Unable to fetch external calendar';
    db.transaction(() => {
      requireParent(db, actor, household);
      db.prepare('UPDATE calendar_external_feed SET last_error = ? WHERE id = ? AND household_id = ?')
        .run(message, feedId, household);
    }).immediate();
    throw err;
  }

  let parsed;
  try {
    parsed = parseIcsCalendar(rawIcs, timezone);
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 200) : 'Unable to parse external calendar';
    db.transaction(() => {
      requireParent(db, actor, household);
      db.prepare('UPDATE calendar_external_feed SET last_error = ? WHERE id = ? AND household_id = ?')
        .run(message, feedId, household);
    }).immediate();
    throw err;
  }

  return db.transaction(() => {
    requireParent(db, actor, household);
    const stillExists = db.prepare('SELECT 1 FROM calendar_external_feed WHERE id = ? AND household_id = ?').get(feedId, household);
    if (!stillExists) throw new Error('External feed not found');

    const existingRows = db.prepare(`
      SELECT e.id, e.title, e.start_date, e.end_date, e.start_time, e.end_time, e.all_day, e.weekdays,
        (SELECT i.source_uid FROM calendar_import_item i WHERE i.event_id = e.id AND i.household_id = e.household_id AND i.source_uid IS NOT NULL LIMIT 1) AS source_uid
      FROM calendar_event e
      WHERE e.household_id = ? AND e.cancelled = 0
    `).all(household) as {
      id: string;
      title: string;
      start_date: string;
      end_date: string | null;
      start_time: string | null;
      end_time: string | null;
      all_day: number;
      weekdays: string | null;
      source_uid: string | null;
    }[];

    const existing: ExistingCalendarEvent[] = existingRows.map(row => ({
      id: row.id,
      title: row.title,
      date: row.start_date,
      endDate: row.end_date,
      startTime: row.start_time,
      endTime: row.end_time,
      allDay: Boolean(row.all_day),
      weekdays: row.weekdays ? JSON.parse(row.weekdays) as number[] : [],
      sourceUid: row.source_uid
    }));

    const toAdd = [];
    let skipped = 0;
    const seenUids = new Set<string>();

    for (const item of parsed.events) {
      if (item.sourceUid && seenUids.has(item.sourceUid)) {
        skipped += 1;
        continue;
      }
      const match = findDuplicateMatch({
        sourceUid: item.sourceUid,
        title: item.title,
        date: item.date,
        allDay: item.allDay,
        startTime: item.startTime,
        weekdays: item.weekdays
      }, existing);
      if (match) {
        skipped += 1;
        continue;
      }
      if (item.sourceUid) seenUids.add(item.sourceUid);
      toAdd.push(item);
    }

    const now = new Date().toISOString();
    if (toAdd.length > 0) {
      const batchId = randomUUID();
      const firstDate = toAdd.map(e => e.date).sort()[0] ?? null;
      db.prepare(
        'INSERT INTO calendar_import_batch (id, household_id, actor_id, import_key, payload_hash, added_count, skipped_count, first_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(batchId, household, actor, `feed:${feedId}:${batchId}`, digest(`${feedId}:${now}`), toAdd.length, skipped, firstDate, now);

      const insertEvent = db.prepare(
        'INSERT INTO calendar_event (id, household_id, creator_id, title, description, location, start_date, end_date, start_time, end_time, all_day, recurrence, weekdays, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      const insertImportItem = db.prepare(
        'INSERT INTO calendar_import_item (batch_id, event_id, household_id, source_uid) VALUES (?, ?, ?, ?)'
      );

      for (const item of toAdd) {
        const eventId = randomUUID();
        const provenance = `Synced from ${feed.name}`;
        const description = item.description ? `${item.description}\n\n${provenance}` : provenance;
        insertEvent.run(
          eventId,
          household,
          actor,
          item.title.slice(0, 120),
          description.slice(0, 1000),
          item.location ? item.location.slice(0, 200) : null,
          item.date,
          item.endDate || null,
          item.allDay ? null : item.startTime,
          item.allDay ? null : item.endTime,
          Number(item.allDay),
          item.weekdays.length ? 'weekly' : 'none',
          item.weekdays.length ? JSON.stringify(item.weekdays) : null,
          now,
          now
        );
        insertImportItem.run(batchId, eventId, household, item.sourceUid ?? null);
      }
    }

    db.prepare('UPDATE calendar_external_feed SET last_synced_at = ?, last_error = NULL WHERE id = ? AND household_id = ?')
      .run(now, feedId, household);

    return { added: toAdd.length, skipped };
  }).immediate();
}
