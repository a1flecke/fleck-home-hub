import { expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { migrate } from '../src/lib/server/identity';
import { createMeal, listMeals } from '../src/lib/server/meals';
import {
  createRecipe,
  deleteRecipe,
  listRecipes,
  saveMealToRecipeBox,
  scheduleRecipe,
  updateRecipe
} from '../src/lib/server/recipe-box';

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

it('manages Recipe Box favorites with parent-only writes, kid note redaction, search/tag/type filters, and scheduling', async () => {
  const db = await setupDb();
  try {
    expect(() => createRecipe(db, 'kid', 'home', { title: 'Pancakes', ingredients: '2 cups flour' })).toThrow('Not authorized');
    expect(() => createRecipe(db, 'outsider', 'home', { title: 'Pancakes', ingredients: '2 cups flour' })).toThrow('Not authorized');
    expect(() => createRecipe(db, 'parent', 'home', { title: 'Bad URL', ingredients: '', recipeUrl: 'javascript:alert(1)' })).toThrow();

    const pancakesId = createRecipe(db, 'parent', 'home', {
      title: 'Buttermilk Pancakes',
      mealType: 'breakfast',
      servings: 4,
      ingredients: '2 cups flour\n2 eggs\n1.5 cups buttermilk',
      notes: 'Secret vanilla splash',
      source: 'Grandma',
      tags: 'Weekend, Kid-Friendly'
    });
    const tacosId = createRecipe(db, 'parent', 'home', {
      title: 'Sheet Pan Tacos',
      mealType: 'dinner',
      ingredients: '1 lb ground beef\ntortillas',
      tags: 'quick, kid-friendly'
    });

    // Parent sees notes; kid sees recipes without private notes; outsider rejected
    expect(listRecipes(db, 'parent', 'home').find(r => r.id === pancakesId)?.notes).toBe('Secret vanilla splash');
    expect(listRecipes(db, 'kid', 'home').find(r => r.id === pancakesId)?.notes).toBeNull();
    expect(() => listRecipes(db, 'outsider', 'home')).toThrow('Not authorized');

    // Search, tag, and mealType filters
    expect(listRecipes(db, 'parent', 'home', { query: 'buttermilk' }).map(r => r.id)).toEqual([pancakesId]);
    expect(listRecipes(db, 'parent', 'home', { tag: 'quick' }).map(r => r.id)).toEqual([tacosId]);
    expect(listRecipes(db, 'parent', 'home', { mealType: 'breakfast' }).map(r => r.id)).toEqual([pancakesId]);

    // Update recipe
    updateRecipe(db, 'parent', 'home', tacosId, {
      title: 'Crispy Sheet Pan Tacos',
      mealType: 'dinner',
      ingredients: '1 lb ground beef\ntortillas\nsalsa',
      tags: 'quick, tuesday'
    });
    expect(listRecipes(db, 'parent', 'home', { tag: 'tuesday' })[0]?.title).toBe('Crispy Sheet Pan Tacos');

    // Schedule recipe onto a date
    scheduleRecipe(db, 'parent', 'home', pancakesId, { date: '2026-04-05', time: '08:30', shared: true });
    const scheduled = listMeals(db, 'kid', 'home', '2026-04-05');
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0]).toMatchObject({
      title: 'Buttermilk Pancakes',
      mealType: 'breakfast',
      time: '08:30',
      shared: true,
      notes: null
    });

    // Save an existing planned meal directly to Recipe Box
    const lunchId = createMeal(db, 'parent', 'home', {
      title: 'Turkey Wrap',
      date: '2026-04-05',
      mealType: 'lunch',
      ingredients: 'turkey\nspinach wrap',
      shared: true
    });
    const savedFromMealId = saveMealToRecipeBox(db, 'parent', 'home', lunchId, 'workday, quick');
    expect(listRecipes(db, 'parent', 'home', { mealType: 'lunch' })).toEqual([
      expect.objectContaining({ id: savedFromMealId, title: 'Turkey Wrap', mealType: 'lunch', tags: 'workday, quick' })
    ]);

    // Delete recipe (cross-household rejected)
    expect(() => deleteRecipe(db, 'outsider', 'other', pancakesId)).toThrow();
    deleteRecipe(db, 'parent', 'home', pancakesId);
    expect(listRecipes(db, 'parent', 'home').some(r => r.id === pancakesId)).toBe(false);
  } finally {
    db.close();
  }
});
