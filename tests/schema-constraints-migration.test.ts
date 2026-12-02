import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const expectedIndexes = ['expense_pause_one_open'];
const expectedTriggers = [
  'expense_pause_dates_insert',
  'expense_pause_dates_update',
  'membership_keep_active_parent_update',
  'membership_keep_active_parent_delete'
];

it('adds expense_pause and membership constraints without altering valid household data', () => {
  const baseline = mkdtempSync(join(tmpdir(), 'schema-constraints-upgrade-'));
  const db = new Database(':memory:');
  try {
    db.pragma('foreign_keys = ON');
    db.exec(readFileSync('drizzle/auth/0001_better_auth.sql', 'utf8'));
    const journal = JSON.parse(readFileSync('drizzle/meta/_journal.json', 'utf8')) as { entries: { tag: string; idx: number; when: number }[] };
    const boundary = '0029_performance_indexes';
    const prefix = (entries: typeof journal.entries) => entries.slice(0, entries.findIndex(entry => entry.tag === boundary) + 1);
    const previous = prefix(journal.entries);
    expect(previous.at(-1)?.tag).toBe(boundary);
    expect(prefix([...journal.entries, { tag: 'future', idx: 999, when: Number.MAX_SAFE_INTEGER }])).toEqual(previous);

    mkdirSync(join(baseline, 'meta'));
    for (const { tag } of previous) copyFileSync(`drizzle/${tag}.sql`, join(baseline, `${tag}.sql`));
    writeFileSync(join(baseline, 'meta/_journal.json'), JSON.stringify({ ...journal, entries: previous }));
    migrate(drizzle(db), { migrationsFolder: baseline });

    const objects = (type: 'index' | 'trigger') => new Set(
      db.prepare('SELECT name FROM sqlite_master WHERE type = ?').pluck().all(type) as string[]
    );
    for (const name of expectedIndexes) expect(objects('index').has(name)).toBe(false);
    for (const name of expectedTriggers) expect(objects('trigger').has(name)).toBe(false);

    db.exec(`
      INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES
        ('parent-a', 'Parent A', 'a@example.test', 0, 0, 0),
        ('parent-b', 'Parent B', 'b@example.test', 0, 0, 0),
        ('solo-parent', 'Solo Parent', 'solo@example.test', 0, 0, 0),
        ('kid-a', 'Kid A', 'kid@children.fleck.invalid', 0, 0, 0);
      INSERT INTO household VALUES ('home-two', 'Two Parents'), ('home-solo', 'Solo Parent');
      INSERT INTO membership (user_id, household_id, role) VALUES
        ('parent-a', 'home-two', 'parent'),
        ('parent-b', 'home-two', 'parent'),
        ('kid-a', 'home-two', 'kid'),
        ('solo-parent', 'home-solo', 'parent');
      INSERT INTO expense (id, household_id, creator_id, due_date, cadence, state, created_at, updated_at)
        VALUES ('exp-1', 'home-two', 'parent-a', '2026-11-01', 'monthly', 'paused', 'before', 'before');
      INSERT INTO expense_version (expense_id, effective_date, title, amount_cents, actor_id, created_at)
        VALUES ('exp-1', '0000-01-01', 'Internet', 7500, 'parent-a', 'before');
      INSERT INTO expense_pause (expense_id, start_date, end_date, actor_id, created_at) VALUES
        ('exp-1', '2026-11-01', '2026-11-01', 'parent-a', 'before'),
        ('exp-1', '2026-12-01', NULL, 'parent-a', 'before');
    `);

    const snapshot = () => [
      db.prepare('SELECT * FROM membership ORDER BY household_id, user_id').all(),
      db.prepare('SELECT * FROM expense_pause ORDER BY start_date').all()
    ];
    const before = snapshot();

    migrate(drizzle(db), { migrationsFolder: 'drizzle' });
    migrate(drizzle(db), { migrationsFolder: 'drizzle' });

    for (const name of expectedIndexes) expect(objects('index').has(name)).toBe(true);
    for (const name of expectedTriggers) expect(objects('trigger').has(name)).toBe(true);
    expect(snapshot()).toEqual(before);
    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');

    // expense_pause: reject a second open pause and reject end_date < start_date.
    expect(() => db.prepare("INSERT INTO expense_pause VALUES ('exp-1', '2026-12-10', NULL, 'parent-a', 'now')").run()).toThrow();
    expect(() => db.prepare("INSERT INTO expense_pause VALUES ('exp-1', '2026-10-10', '2026-10-09', 'parent-a', 'now')").run()).toThrow(/end date/i);
    expect(() => db.prepare("UPDATE expense_pause SET end_date = '2026-11-30' WHERE expense_id = 'exp-1' AND end_date IS NULL").run()).toThrow(/end date/i);
    // Closing the open pause on the same day succeeds, and a new open pause can then be inserted.
    db.prepare("UPDATE expense_pause SET end_date = '2026-12-01' WHERE expense_id = 'exp-1' AND end_date IS NULL").run();
    db.prepare("INSERT INTO expense_pause VALUES ('exp-1', '2026-12-15', NULL, 'parent-a', 'now')").run();

    // membership: reject demoting, moving, or deleting the sole active parent.
    expect(() => db.prepare("UPDATE membership SET role = 'kid' WHERE user_id = 'solo-parent' AND household_id = 'home-solo'").run()).toThrow(/active parent/);
    expect(() => db.prepare("UPDATE membership SET household_id = 'home-two' WHERE user_id = 'solo-parent' AND household_id = 'home-solo'").run()).toThrow(/active parent/);
    expect(() => db.prepare("DELETE FROM membership WHERE user_id = 'solo-parent' AND household_id = 'home-solo'").run()).toThrow(/active parent/);

    // When another active parent remains, demoting or deleting one parent is allowed.
    db.prepare("UPDATE membership SET role = 'kid' WHERE user_id = 'parent-b' AND household_id = 'home-two'").run();
    expect(() => db.prepare("UPDATE membership SET role = 'kid' WHERE user_id = 'parent-a' AND household_id = 'home-two'").run()).toThrow(/active parent/);
    db.prepare("UPDATE membership SET role = 'parent' WHERE user_id = 'parent-b' AND household_id = 'home-two'").run();
    db.prepare("DELETE FROM membership WHERE user_id = 'parent-b' AND household_id = 'home-two'").run();
    expect(() => db.prepare("DELETE FROM membership WHERE user_id = 'parent-a' AND household_id = 'home-two'").run()).toThrow(/active parent/);

    // Deleting an entire household still cascades its memberships cleanly.
    db.prepare("DELETE FROM household WHERE id = 'home-solo'").run();
    expect(db.prepare("SELECT count(*) AS n FROM membership WHERE household_id = 'home-solo'").get()).toEqual({ n: 0 });
  } finally {
    db.close();
    rmSync(baseline, { recursive: true, force: true });
  }
});
