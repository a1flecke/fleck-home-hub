import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate as migrateDrizzle } from 'drizzle-orm/better-sqlite3/migrator';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

it('upgrades from 0034_calendar_feeds to add recipe_box_item and meal.meal_type without altering existing meals', () => {
  const directory = mkdtempSync(join(tmpdir(), 'recipe-box-migration-'));
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync('drizzle/auth/0001_better_auth.sql', 'utf8'));
    mkdirSync(join(directory, 'meta'));
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: { tag: string }[] };
    const prefix = (entries: { tag: string }[]) => entries.slice(0, entries.findIndex(entry => entry.tag === '0034_calendar_feeds') + 1);
    const baseline = prefix(journal.entries);
    expect(baseline.at(-1)?.tag).toBe('0034_calendar_feeds');
    expect(prefix([...journal.entries, { tag: '9999_future' }])).toEqual(baseline);
    journal.entries = baseline;
    for (const entry of baseline) copyFileSync(`drizzle/${entry.tag}.sql`, join(directory, `${entry.tag}.sql`));
    writeFileSync(join(directory, 'meta/_journal.json'), JSON.stringify(journal));
    migrateDrizzle(drizzle(db), { migrationsFolder: directory });

    const mealColsBefore = (db.prepare('PRAGMA table_info(meal)').all() as { name: string }[]).map(c => c.name);
    expect(mealColsBefore).not.toContain('meal_type');
    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'recipe_box_item'").get()).toBeUndefined();

    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run('parent', 'Parent', 'parent@example.test');
    db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Synthetic');
    db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent', 'home');
    db.prepare("INSERT INTO meal (id, household_id, title, meal_date, created_at, updated_at) VALUES ('m1', 'home', 'Tacos', '2026-04-01', 'now', 'now')").run();

    migrateDrizzle(drizzle(db), { migrationsFolder: 'drizzle' });

    expect(db.prepare("SELECT name FROM sqlite_master WHERE name = 'recipe_box_item'").get()).toEqual({ name: 'recipe_box_item' });
    expect(db.prepare('SELECT id, title, meal_type FROM meal').all()).toEqual([{ id: 'm1', title: 'Tacos', meal_type: 'dinner' }]);
    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
