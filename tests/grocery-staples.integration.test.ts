import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { addGroceryStaple, listGroceryStaples, removeGroceryStaple } from '../src/lib/server/groceries';

async function setup() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  await migrate(db);
  for (const id of ['parent', 'kid', 'outsider', 'disabled']) {
    db.prepare('INSERT INTO user (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 0, 0, 0)').run(id, id, `${id}@example.test`);
  }
  db.prepare('INSERT INTO household VALUES (?, ?), (?, ?)').run('home', 'Home', 'other', 'Other');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('parent', 'home', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('kid', 'home', 'kid');
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run('outsider', 'other', 'parent');
  db.prepare('INSERT INTO membership (user_id, household_id, role, disabled_at, disabled_by) VALUES (?, ?, ?, ?, ?)').run('disabled', 'home', 'parent', Date.now(), 'parent');
  return db;
}

describe('grocery pantry staples service (#176)', () => {
  it('adds, lists, deduplicates, and removes household staples within active membership', async () => {
    const db = await setup();
    try {
      const id = addGroceryStaple(db, 'parent', 'home', { name: 'Whole Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs' });
      addGroceryStaple(db, 'kid', 'home', { name: 'Bananas', quantity: '1', unit: 'bunch', category: 'Produce' });

      expect(() => addGroceryStaple(db, 'parent', 'home', { name: 'whole milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs' }))
        .toThrow('Staple already saved');

      const staples = listGroceryStaples(db, 'parent', 'home');
      expect(staples.map(s => ({ name: s.name, category: s.category }))).toEqual([
        { name: 'Bananas', category: 'Produce' },
        { name: 'Whole Milk', category: 'Dairy & Eggs' }
      ]);

      // Cross-household and disabled callers are rejected.
      expect(() => listGroceryStaples(db, 'outsider', 'home')).toThrow('Not authorized');
      expect(() => listGroceryStaples(db, 'disabled', 'home')).toThrow('Not authorized');
      expect(() => removeGroceryStaple(db, 'outsider', 'home', id)).toThrow('Not authorized');

      removeGroceryStaple(db, 'parent', 'home', id);
      expect(listGroceryStaples(db, 'parent', 'home').map(s => s.name)).toEqual(['Bananas']);
    } finally { db.close(); }
  });
});
