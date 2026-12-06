import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('adds grocery_staple table while preserving existing grocery items', () => {
  const baseline = mkdtempSync(join(tmpdir(), 'grocery-staples-upgrade-'));
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync('drizzle/auth/0001_better_auth.sql', 'utf8'));
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: { tag: string; idx: number; when: number }[] };
    const boundary = '0031_grocery_category';
    const prefix = (entries: typeof journal.entries) => entries.slice(0, entries.findIndex(entry => entry.tag === boundary) + 1);
    const previous = prefix(journal.entries);
    expect(previous.at(-1)?.tag).toBe(boundary);
    expect(prefix([...journal.entries, { tag: 'future', idx: 999, when: Number.MAX_SAFE_INTEGER }])).toEqual(previous);

    mkdirSync(join(baseline, 'meta'));
    for (const { tag } of previous) copyFileSync(`drizzle/${tag}.sql`, join(baseline, `${tag}.sql`));
    writeFileSync(join(baseline, 'meta/_journal.json'), JSON.stringify({ ...journal, entries: previous }));
    migrate(drizzle(db), { migrationsFolder: baseline });

    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'grocery_staple'").get()).toBeUndefined();

    db.exec(`
      INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('parent', 'Parent', 'p@example.test', 0, 0, 0);
      INSERT INTO household VALUES ('home', 'Home');
      INSERT INTO membership (user_id, household_id, role) VALUES ('parent', 'home', 'parent');
      INSERT INTO grocery_item (id, household_id, name, quantity, unit, category, completed, version, created_by, updated_by, created_at, updated_at)
        VALUES ('item-1', 'home', 'Milk', '1', 'gal', 'Dairy & Eggs', 0, 1, 'parent', 'parent', '2026-12-01', '2026-12-01');
    `);

    migrate(drizzle(db), { migrationsFolder: 'drizzle' });
    migrate(drizzle(db), { migrationsFolder: 'drizzle' });

    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'grocery_staple'").get()).toEqual({ name: 'grocery_staple' });
    expect(db.prepare('SELECT id, name, category FROM grocery_item WHERE id = ?').get('item-1')).toEqual({
      id: 'item-1',
      name: 'Milk',
      category: 'Dairy & Eggs'
    });
    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
  } finally {
    db.close();
    rmSync(baseline, { recursive: true, force: true });
  }
});
