import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import {
  normalizePinCategory,
  normalizePinVisibility,
  type PinCategory,
  type PinVisibility
} from '../pinboard/domain';

export type PinInput = {
  title: string;
  body: string;
  category?: PinCategory | string;
  visibility?: PinVisibility | string;
  pinned?: boolean;
};

export type HouseholdPin = {
  id: string;
  title: string;
  body: string;
  category: PinCategory;
  visibility: PinVisibility;
  pinned: boolean;
  updatedAt: string;
};

const MAX_PINS = 100;

function authorize(db: Database.Database, actor: string, household: string, parent = false): 'parent' | 'kid' {
  const member = db.prepare('SELECT role FROM active_membership WHERE user_id = ? AND household_id = ?').get(actor, household) as { role: 'parent' | 'kid' } | undefined;
  if (!member || (parent && member.role !== 'parent')) throw new Error('Not authorized');
  return member.role;
}

function validatePin(input: PinInput) {
  const title = input.title.trim();
  const body = input.body.trim();
  const category = normalizePinCategory(input.category);
  const visibility = normalizePinVisibility(input.visibility);
  if (!title || title.length > 120 || !body || body.length > 4000) {
    throw new Error('Invalid pin');
  }
  return { title, body, category, visibility, pinned: Boolean(input.pinned) };
}

export function createPin(db: Database.Database, actor: string, household: string, input: PinInput): string {
  const values = validatePin(input);
  const id = randomUUID();
  const now = new Date().toISOString();
  db.transaction(() => {
    authorize(db, actor, household, true);
    db.prepare(
      'INSERT INTO household_pin (id, household_id, title, body, category, visibility, pinned, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      household,
      values.title,
      values.body,
      values.category,
      values.visibility,
      Number(values.pinned),
      actor,
      now,
      now
    );
  }).immediate();
  return id;
}

export function updatePin(db: Database.Database, actor: string, household: string, id: string, input: PinInput): void {
  const values = validatePin(input);
  const now = new Date().toISOString();
  db.transaction(() => {
    authorize(db, actor, household, true);
    const updated = db.prepare(
      'UPDATE household_pin SET title = ?, body = ?, category = ?, visibility = ?, pinned = ?, updated_at = ? WHERE id = ? AND household_id = ?'
    ).run(
      values.title,
      values.body,
      values.category,
      values.visibility,
      Number(values.pinned),
      now,
      id,
      household
    );
    if (!updated.changes) throw new Error('Pin not found');
  }).immediate();
}

export function deletePin(db: Database.Database, actor: string, household: string, id: string): void {
  db.transaction(() => {
    authorize(db, actor, household, true);
    const deleted = db.prepare('DELETE FROM household_pin WHERE id = ? AND household_id = ?').run(id, household);
    if (!deleted.changes) throw new Error('Pin not found');
  }).immediate();
}

export function listPins(
  db: Database.Database,
  actor: string,
  household: string,
  filters?: { category?: PinCategory | ''; query?: string }
): HouseholdPin[] {
  const role = authorize(db, actor, household);
  const category = filters?.category ? normalizePinCategory(filters.category) : '';
  const query = (filters?.query ?? '').trim().toLowerCase();

  const visibilityClause = role === 'parent' ? '' : " AND visibility = 'family'";
  const rows = db.prepare(`
    SELECT id, title, body, category, visibility, pinned, updated_at AS updatedAt
    FROM household_pin
    WHERE household_id = ?${visibilityClause}
    ORDER BY pinned DESC, updated_at DESC, title COLLATE NOCASE, id
    LIMIT ?
  `).all(household, MAX_PINS) as {
    id: string;
    title: string;
    body: string;
    category: string;
    visibility: string;
    pinned: number;
    updatedAt: string;
  }[];

  return rows
    .map(row => ({
      id: row.id,
      title: row.title,
      body: row.body,
      category: normalizePinCategory(row.category),
      visibility: normalizePinVisibility(row.visibility),
      pinned: Boolean(row.pinned),
      updatedAt: row.updatedAt
    }))
    .filter(pin => {
      if (category && pin.category !== category) return false;
      if (query) {
        const haystack = `${pin.title} ${pin.body}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
}
