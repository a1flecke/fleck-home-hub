import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate as migrateDrizzle } from 'drizzle-orm/better-sqlite3/migrator';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

it('upgrades from 0035_recipe_box_and_meal_types to add notification tables cleanly', () => {
  const directory = mkdtempSync(join(tmpdir(), 'notifications-migration-'));
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync('drizzle/auth/0001_better_auth.sql', 'utf8'));
    mkdirSync(join(directory, 'meta'));
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: { tag: string }[] };
    const prefix = (entries: { tag: string }[]) => entries.slice(0, entries.findIndex(entry => entry.tag === '0035_recipe_box_and_meal_types') + 1);
    const baseline = prefix(journal.entries);
    expect(baseline.at(-1)?.tag).toBe('0035_recipe_box_and_meal_types');
    expect(prefix([...journal.entries, { tag: '9999_future' }])).toEqual(baseline);
    journal.entries = baseline;
    for (const entry of baseline) copyFileSync(`drizzle/${entry.tag}.sql`, join(directory, `${entry.tag}.sql`));
    writeFileSync(join(directory, 'meta/_journal.json'), JSON.stringify(journal));
    migrateDrizzle(drizzle(db), { migrationsFolder: directory });

    expect(db.prepare("SELECT name FROM sqlite_master WHERE name IN ('notification_preference', 'notification_dismissal')").all()).toEqual([]);

    migrateDrizzle(drizzle(db), { migrationsFolder: 'drizzle' });

    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE name IN ('notification_preference', 'notification_dismissal') ORDER BY name").pluck().all()
    ).toEqual(['notification_dismissal', 'notification_preference']);
    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
