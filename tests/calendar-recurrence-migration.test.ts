import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate as migrateDrizzle } from 'drizzle-orm/better-sqlite3/migrator';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

it('upgrades from 0032_grocery_staples to add calendar recurrence and multi-day columns while backfilling weekly rows', () => {
  const directory = mkdtempSync(join(tmpdir(), 'calendar-recurrence-migration-'));
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync('drizzle/auth/0001_better_auth.sql', 'utf8'));
    mkdirSync(join(directory, 'meta'));
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: { tag: string }[] };
    const prefix = (entries: { tag: string }[]) => entries.slice(0, entries.findIndex(entry => entry.tag === '0032_grocery_staples') + 1);
    const baseline = prefix(journal.entries);
    expect(baseline.at(-1)?.tag).toBe('0032_grocery_staples');
    expect(prefix([...journal.entries, { tag: '9999_future_entry' }])).toEqual(baseline);
    journal.entries = baseline;
    for (const entry of baseline) copyFileSync(`drizzle/${entry.tag}.sql`, join(directory, `${entry.tag}.sql`));
    writeFileSync(join(directory, 'meta/_journal.json'), JSON.stringify(journal));
    migrateDrizzle(drizzle(db), { migrationsFolder: directory });

    const columnsBefore = (db.prepare('PRAGMA table_info(calendar_event)').all() as { name: string }[]).map(col => col.name);
    expect(columnsBefore).not.toContain('recurrence');
    expect(columnsBefore).not.toContain('span_end_date');

    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run('parent', 'Parent', 'parent@example.test');
    db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Synthetic');
    db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent', 'home');
    db.prepare('INSERT INTO calendar_event (id, household_id, creator_id, title, start_date, all_day, weekdays, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, NULL, ?, ?)').run('one-off', 'home', 'parent', 'Dentist', '2026-04-01', 'now', 'now');
    db.prepare('INSERT INTO calendar_event (id, household_id, creator_id, title, start_date, all_day, weekdays, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)').run('weekly', 'home', 'parent', 'Soccer', '2026-04-01', '[3]', 'now', 'now');

    migrateDrizzle(drizzle(db), { migrationsFolder: 'drizzle' });

    const rows = db.prepare('SELECT id, recurrence, span_end_date, weekdays FROM calendar_event ORDER BY id').all();
    expect(rows).toEqual([
      { id: 'one-off', recurrence: 'none', span_end_date: null, weekdays: null },
      { id: 'weekly', recurrence: 'weekly', span_end_date: null, weekdays: '[3]' }
    ]);
    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
