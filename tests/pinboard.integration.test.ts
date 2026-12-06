import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import {
  createPin,
  deletePin,
  listPins,
  updatePin
} from '../src/lib/server/pinboard';

async function setupDb() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const id of ['parent', 'kid', 'outsider']) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, id, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?)').run('home', 'Home');
  db.prepare('INSERT INTO household VALUES (?, ?)').run('other', 'Other');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('parent', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'kid')").run('kid', 'home');
  db.prepare("INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, 'parent')").run('outsider', 'other');
  return db;
}

it('enforces parent-only pin writes, visibility scoping for kids, pinned ordering, and category/search filters', async () => {
  const db = await setupDb();
  try {
    expect(() => createPin(db, 'kid', 'home', { title: 'Wi-Fi', body: 'guest123' })).toThrow('Not authorized');
    expect(() => createPin(db, 'outsider', 'home', { title: 'Wi-Fi', body: 'guest123' })).toThrow('Not authorized');
    expect(() => createPin(db, 'parent', 'home', { title: '  ', body: 'empty title' })).toThrow('Invalid pin');

    const wifiId = createPin(db, 'parent', 'home', {
      title: 'Guest Wi-Fi',
      body: 'Network: FleckHome\nPassword: sunny-day-42',
      category: 'wifi',
      visibility: 'family',
      pinned: true
    });
    const alarmId = createPin(db, 'parent', 'home', {
      title: 'Alarm & Safe Codes',
      body: 'Safe: 1234',
      category: 'home',
      visibility: 'parents',
      pinned: false
    });
    const doctorId = createPin(db, 'parent', 'home', {
      title: 'Pediatrician',
      body: 'Dr. Rivera: 555-0199',
      category: 'medical',
      visibility: 'family',
      pinned: false
    });

    // Outsider cannot read
    expect(() => listPins(db, 'outsider', 'home')).toThrow('Not authorized');

    // Parent sees all 3 with pinned first
    const parentPins = listPins(db, 'parent', 'home');
    expect(parentPins.map(p => p.id)).toEqual([wifiId, alarmId, doctorId]);

    // Kid sees ONLY family-visible pins, never parents-only
    const kidPins = listPins(db, 'kid', 'home');
    expect(kidPins.map(p => p.id)).toEqual([wifiId, doctorId]);

    // Category and search filters
    expect(listPins(db, 'parent', 'home', { category: 'medical' }).map(p => p.id)).toEqual([doctorId]);
    expect(listPins(db, 'kid', 'home', { query: 'rivera' }).map(p => p.id)).toEqual([doctorId]);
    expect(listPins(db, 'kid', 'home', { query: '1234' })).toEqual([]);

    // Update pin visibility and title
    updatePin(db, 'parent', 'home', doctorId, {
      title: 'Family Pediatrician',
      body: 'Dr. Rivera: 555-0199 (Main St)',
      category: 'medical',
      visibility: 'family',
      pinned: true
    });
    expect(listPins(db, 'parent', 'home', { category: 'medical' })[0]).toMatchObject({
      title: 'Family Pediatrician',
      pinned: true
    });

    // Cross-household and kid delete rejected
    expect(() => deletePin(db, 'outsider', 'other', wifiId)).toThrow();
    expect(() => deletePin(db, 'kid', 'home', wifiId)).toThrow('Not authorized');

    deletePin(db, 'parent', 'home', alarmId);
    expect(listPins(db, 'parent', 'home').some(p => p.id === alarmId)).toBe(false);
  } finally {
    db.close();
  }
});
