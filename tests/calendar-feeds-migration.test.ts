import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate as migrateDrizzle } from 'drizzle-orm/better-sqlite3/migrator';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

it('upgrades from 0033_calendar_recurrence to add calendar feed tables without altering existing events', () => {
  const directory = mkdtempSync(join(tmpdir(), 'calendar-feeds-migration-'));
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync('drizzle/auth/0001_better_auth.sql', 'utf8'));
    mkdirSync(join(directory, 'meta'));
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: { tag: string }[] };
    const prefix = (entries: { tag: string }[]) => entries.slice(0, entries.findIndex(entry => entry.tag === '0033_calendar_recurrence') + 1);
    const baseline = prefix(journal.entries);
    expect(baseline.at(-1)?.tag).toBe('0033_calendar_recurrence');
    expect(prefix([...journal.entries, { tag: '9999_future' }])).toEqual(baseline);
    journal.entries = baseline;
    for (const entry of baseline) copyFileSync(`drizzle/${entry.tag}.sql`, join(directory, `${entry.tag}.sql`));
    writeFileSync(join(directory, 'meta/_journal.json'), JSON.stringify(journal));
    migrateDrizzle(drizzle(db), { migrationsFolder: directory });

    expect(db.prepare("SELECT name FROM sqlite_master WHERE name IN ('calendar_feed_token', 'calendar_external_feed')").all()).toEqual([]);

    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run('parent', 'Parent', 'parent@example.test');
    db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Synthetic');
    db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent', 'home');
    db.prepare("INSERT INTO calendar_event (id, household_id, creator_id, title, start_date, all_day, recurrence, created_at, updated_at) VALUES ('evt', 'home', 'parent', 'Existing', '2026-04-01', 1, 'monthly', 'now', 'now')").run();
    const before = db.prepare('SELECT * FROM calendar_event').all();

    migrateDrizzle(drizzle(db), { migrationsFolder: 'drizzle' });

    expect(db.prepare('SELECT * FROM calendar_event').all()).toEqual(before);
    expect(
      db.prepare("SELECT name FROM sqlite_master WHERE name IN ('calendar_feed_token', 'calendar_external_feed') ORDER BY name").pluck().all()
    ).toEqual(['calendar_external_feed', 'calendar_feed_token']);
    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
  } finally {
    db.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
