import { expect, test, type Page } from '@playwright/test';
import { freshHousehold, signInAs, type SeededMember } from './support/households';
import { hydrated, settle } from './support/navigation';
import { pageModule } from './support/modules';

// e2e-isolation: fresh-households
// Every test shops in its own household, so list-wide counts, bought items and clears never
// depend on another test or on a repetition of this one.

/** A parent and a child, plus a disabled member for rejection checks. */
function groceryHousehold() {
  return freshHousehold({ members: [
    { name: 'Sample Parent', role: 'parent' },
    { name: 'Sample Kid', role: 'kid' },
    { name: 'Disabled Grocery Member', role: 'kid', disabled: true }
  ] });
}

/** Signs in through the form, as a family member would. */
async function signIn(page: Page, member: SeededMember) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(member.email);
  await page.getByLabel('Password').fill(member.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: /Hello, |My Day/ })).toBeVisible();
}

async function showBought(page: Page) {
  const bought = page.locator('details[data-grocery-group="bought"]');
  if (!(await bought.evaluate(element => (element as HTMLDetailsElement).open))) await bought.locator(':scope > summary').click();
}


test('a household member adds and completes an item', async ({ page }) => {
  const household = await groceryHousehold();
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Synthetic apples');
  await add.getByLabel('Quantity', { exact: true }).fill('2');
  await add.getByLabel('Unit', { exact: true }).fill('bags');
  await add.getByRole('button', { name: 'Add item' }).click();
  const item = page.getByRole('article').filter({ hasText: 'Synthetic apples' });
  await expect(item).toContainText('2 bags');
  await item.getByRole('button', { name: 'Mark bought' }).click();
  await showBought(page);
  await expect(item).toContainText('Bought');
});

test('a parent selects meal ingredients and confirms an existing item', async ({ page }) => {
  const household = await groceryHousehold();
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/meals?date=2099-06-01');
  await page.getByText('Add a meal', { exact: true }).click();
  const add = page.getByRole('form', { name: 'Add meal' });
  await add.getByLabel('Meal name').fill('Synthetic grocery dinner');
  await add.getByLabel('Ingredients').fill('2 cups synthetic lentils\n1 carrot');
  await add.getByRole('button', { name: 'Save meal' }).click();
  const meal = page.getByRole('article').filter({ hasText: 'Synthetic grocery dinner' });
  await expect(meal).toBeVisible();
  await meal.getByText('Add ingredients to groceries', { exact: true }).click();
  let ingredients = meal.getByRole('form', { name: 'Add ingredients for Synthetic grocery dinner' });
  await ingredients.getByLabel('2 cups synthetic lentils').check();
  await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
  let review = page.getByRole('region', { name: 'Review ingredients for groceries' });
  let line = review.getByRole('group', { name: '2 cups synthetic lentils' });
  await expect(line.getByLabel('Item name')).toHaveValue('synthetic lentils');
  await expect(line.getByLabel('Quantity')).toHaveValue('2');
  await expect(line.getByLabel('Unit')).toHaveValue('cups');
  await review.getByRole('button', { name: 'Add reviewed items' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Added 1 item and skipped 0\.$/ })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'synthetic lentils' })).toContainText('2 cups');

  await page.goto('/meals?date=2099-06-01');
  await meal.getByText('Add ingredients to groceries', { exact: true }).click();
  ingredients = meal.getByRole('form', { name: 'Add ingredients for Synthetic grocery dinner' });
  await ingredients.getByLabel('2 cups synthetic lentils').check();
  await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
  review = page.getByRole('region', { name: 'Review ingredients for groceries' });
  line = review.getByRole('group', { name: '2 cups synthetic lentils' });
  await expect(line).toContainText('Already on your list: synthetic lentils (2 cups)');
  await expect(line.getByRole('radio', { name: 'Skip this item' })).toBeChecked();
  await line.getByRole('radio', { name: 'Keep separate duplicate' }).check();
  await review.getByRole('button', { name: 'Add reviewed items' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^Added 1 item and skipped 0\.$/ })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'synthetic lentils' })).toHaveCount(2);
  for (const item of await page.getByRole('article').filter({ hasText: 'synthetic lentils' }).all()) await expect(item).toContainText('2 cups');
});

test('a parent reviews parsed quantities, edits one item, skips another and resolves a duplicate', async ({ page }, testInfo) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const onion = `synthetic review onion ${stamp}`;
  const beans = `synthetic black beans ${stamp}`;
  const basil = `Fresh synthetic basil ${stamp}`;
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();

  await page.goto('/groceries');
  const addItem = page.getByRole('form', { name: 'Add grocery item' });
  await addItem.getByLabel('Item', { exact: true }).fill(onion);
  await addItem.getByLabel('Quantity', { exact: true }).fill('2');
  await addItem.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: onion })).toContainText('2');

  await page.goto('/meals?date=2099-09-01');
  await page.getByText('Add a meal', { exact: true }).click();
  const addMeal = page.getByRole('form', { name: 'Add meal' });
  await addMeal.getByLabel('Meal name').fill(`Synthetic review dinner ${stamp}`);
  await addMeal.getByLabel('Ingredients').fill(`2 cups ${beans}\n1 ${onion}\n${basil}`);
  await addMeal.getByRole('button', { name: 'Save meal' }).click();
  const meal = page.getByRole('article').filter({ hasText: `Synthetic review dinner ${stamp}` });
  await meal.getByText('Add ingredients to groceries', { exact: true }).click();
  const ingredients = meal.getByRole('form', { name: `Add ingredients for Synthetic review dinner ${stamp}` });
  await ingredients.getByLabel(`2 cups ${beans}`).check();
  await ingredients.getByLabel(`1 ${onion}`).check();
  await ingredients.getByLabel(basil).check();
  await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();

  const review = page.getByRole('region', { name: 'Review ingredients for groceries' });
  const beansLine = review.getByRole('group', { name: `2 cups ${beans}` });
  const onionLine = review.getByRole('group', { name: `1 ${onion}` });
  const basilLine = review.getByRole('group', { name: basil });
  await expect(beansLine.getByLabel('Item name')).toHaveValue(beans);
  await expect(beansLine.getByLabel('Quantity')).toHaveValue('2');
  await expect(beansLine.getByLabel('Unit')).toHaveValue('cups');
  await expect(onionLine).toContainText(`Already on your list: ${onion} (2)`);
  await expect(onionLine.getByRole('radio', { name: 'Skip this item' })).toBeChecked();
  await expect(basilLine.getByLabel('Item name')).toHaveValue(basil);
  await expect(basilLine.getByLabel('Quantity')).toHaveValue('');
  await page.screenshot({ path: testInfo.outputPath('ingredient-review-mobile.png'), fullPage: true });

  await beansLine.getByLabel('Quantity').fill('3');
  await beansLine.getByLabel('Unit').fill('cans');
  await onionLine.getByRole('radio', { name: 'Keep separate duplicate' }).check();
  await basilLine.getByRole('radio', { name: 'Skip this item' }).check();
  await review.getByRole('button', { name: 'Add reviewed items' }).click();

  await expect(page.getByRole('status').filter({ hasText: /^Added 2 items and skipped 1\.$/ })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: beans })).toContainText('3 cans');
  await expect(page.getByRole('article').filter({ hasText: onion })).toHaveCount(2);
  await expect(page.getByRole('article').filter({ hasText: basil })).toHaveCount(0);
});

test('reviewed ingredient edits work without JavaScript', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const beans = `synthetic native beans ${stamp}`;
  const basil = `Fresh synthetic native basil ${stamp}`;
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/meals?date=2099-09-02');
  await page.getByText('Add a meal', { exact: true }).click();
  const addMeal = page.getByRole('form', { name: 'Add meal' });
  await addMeal.getByLabel('Meal name').fill(`Synthetic native dinner ${stamp}`);
  await addMeal.getByLabel('Ingredients').fill(`2 cups ${beans}\n${basil}`);
  await addMeal.getByRole('button', { name: 'Save meal' }).click();
  await expect(page.getByRole('article').filter({ hasText: `Synthetic native dinner ${stamp}` })).toBeVisible();

  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  try {
    const native = await context.newPage();
    await native.goto('/meals?date=2099-09-02');
    const meal = native.getByRole('article').filter({ hasText: `Synthetic native dinner ${stamp}` });
    await meal.getByText('Add ingredients to groceries', { exact: true }).click();
    const ingredients = meal.getByRole('form', { name: `Add ingredients for Synthetic native dinner ${stamp}` });
    await ingredients.getByLabel(`2 cups ${beans}`).check();
    await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
    const review = native.getByRole('region', { name: 'Review ingredients for groceries' });
    const line = review.getByRole('group', { name: `2 cups ${beans}` });
    await line.getByLabel('Quantity').fill('4');
    await line.getByLabel('Unit').fill('cups');
    await review.getByRole('button', { name: 'Add reviewed items' }).click();
    await expect(native.getByRole('status').filter({ hasText: /^Added 1 item and skipped 0\.$/ })).toBeVisible();
    await expect(native.getByRole('article').filter({ hasText: beans })).toContainText('4 cups');
    await expect(native.getByRole('article').filter({ hasText: basil })).toHaveCount(0);
  } finally { await context.close(); }
});

test('review edits survive delayed hydration', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const beans = `synthetic delayed beans ${stamp}`;
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/meals?date=2099-09-03');
  await page.getByText('Add a meal', { exact: true }).click();
  const addMeal = page.getByRole('form', { name: 'Add meal' });
  await addMeal.getByLabel('Meal name').fill(`Synthetic delayed dinner ${stamp}`);
  await addMeal.getByLabel('Ingredients').fill(`2 cups ${beans}`);
  await addMeal.getByRole('button', { name: 'Save meal' }).click();
  await expect(page.getByRole('article').filter({ hasText: `Synthetic delayed dinner ${stamp}` })).toBeVisible();

  const context = await browser.newContext({ storageState: await page.context().storageState() });
  let release!: () => void, firstRequest!: () => void, secondRequest!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const first = new Promise<void>(resolve => { firstRequest = resolve; });
  const second = new Promise<void>(resolve => { secondRequest = resolve; });
  let requests = 0;
  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('meals'), async route => {
      requests += 1;
      if (requests === 1) firstRequest();
      if (requests === 2) secondRequest();
      await gate;
      await route.continue();
    });
    await delayed.goto('/meals?date=2099-09-03', { waitUntil: 'commit' });
    await first;
    const meal = delayed.getByRole('article').filter({ hasText: `Synthetic delayed dinner ${stamp}` });
    await meal.getByText('Add ingredients to groceries', { exact: true }).click();
    const ingredients = meal.getByRole('form', { name: `Add ingredients for Synthetic delayed dinner ${stamp}` });
    await ingredients.getByLabel(`2 cups ${beans}`).check();
    await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
    await second;
    const review = delayed.getByRole('region', { name: 'Review ingredients for groceries' });
    const line = review.getByRole('group', { name: `2 cups ${beans}` });
    await line.getByLabel('Quantity').fill('5');
    await line.getByLabel('Unit').fill('cans');
    release();
    await hydrated(delayed);
    expect(await review.evaluate(element => Object.fromEntries(new FormData(element.querySelector('form') as HTMLFormElement)))).toMatchObject({ 'name-0': beans, 'quantity-0': '5', 'unit-0': 'cans' });
    await review.getByRole('button', { name: 'Add reviewed items' }).click();
    await expect(delayed.getByRole('article').filter({ hasText: beans })).toContainText('5 cans');
  } finally { release(); await context.close(); }
});

for (const javaScriptEnabled of [true, false]) test(`reviewed ingredient validation preserves edits (JavaScript ${javaScriptEnabled ? 'on' : 'off'})`, async ({ page, browser }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const onion = `synthetic validated onion ${stamp}`;
  const date = '2099-09-04';
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto(`/meals?date=${date}`);
  await page.getByText('Add a meal', { exact: true }).click();
  const addMeal = page.getByRole('form', { name: 'Add meal' });
  await addMeal.getByLabel('Meal name').fill(`Synthetic validated dinner ${stamp}`);
  await addMeal.getByLabel('Ingredients').fill(`1 ${onion}`);
  await addMeal.getByRole('button', { name: 'Save meal' }).click();
  await expect(page.getByRole('article').filter({ hasText: `Synthetic validated dinner ${stamp}` })).toBeVisible();

  const context = await browser.newContext({ javaScriptEnabled, storageState: await page.context().storageState() });
  try {
    const view = await context.newPage();
    await view.goto(`/meals?date=${date}`);
    const meal = view.getByRole('article').filter({ hasText: `Synthetic validated dinner ${stamp}` });
    await meal.getByText('Add ingredients to groceries', { exact: true }).click();
    const ingredients = meal.getByRole('form', { name: `Add ingredients for Synthetic validated dinner ${stamp}` });
    await ingredients.getByLabel(`1 ${onion}`).check();
    await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
    const review = view.getByRole('region', { name: 'Review ingredients for groceries' });
    const line = review.getByRole('group', { name: `1 ${onion}` });
    await line.getByLabel('Item name').fill('   ');
    await line.getByLabel('Quantity').fill('4');
    await line.getByLabel('Unit').fill('bags');
    await review.getByRole('button', { name: 'Add reviewed items' }).click();
    await expect(view.getByRole('status')).toContainText('Check each item name');
    await expect(review).toBeVisible();
    await expect(line.getByLabel('Quantity')).toHaveValue('4');
    await expect(line.getByLabel('Unit')).toHaveValue('bags');
    await line.getByLabel('Item name').fill(`synthetic corrected onion ${stamp}`);
    await review.getByRole('button', { name: 'Add reviewed items' }).click();
    await expect(view.getByRole('status').filter({ hasText: /^Added 1 item and skipped 0\.$/ })).toBeVisible();
    await expect(view.getByRole('article').filter({ hasText: `synthetic corrected onion ${stamp}` })).toContainText('4 bags');
  } finally { await context.close(); }
});

test('a grocery change during review asks for an explicit duplicate decision', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const beans = `synthetic race beans ${stamp}`;
  const date = '2099-09-05';
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto(`/meals?date=${date}`);
  await page.getByText('Add a meal', { exact: true }).click();
  const addMeal = page.getByRole('form', { name: 'Add meal' });
  await addMeal.getByLabel('Meal name').fill(`Synthetic race dinner ${stamp}`);
  await addMeal.getByLabel('Ingredients').fill(`2 cups ${beans}`);
  await addMeal.getByRole('button', { name: 'Save meal' }).click();
  const meal = page.getByRole('article').filter({ hasText: `Synthetic race dinner ${stamp}` });
  await expect(meal).toBeVisible();
  await meal.getByText('Add ingredients to groceries', { exact: true }).click();
  const ingredients = meal.getByRole('form', { name: `Add ingredients for Synthetic race dinner ${stamp}` });
  await ingredients.getByLabel(`2 cups ${beans}`).check();
  await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
  const review = page.getByRole('region', { name: 'Review ingredients for groceries' });
  const line = review.getByRole('group', { name: `2 cups ${beans}` });
  await line.getByLabel('Quantity').fill('4');

  const context = await browser.newContext({ storageState: await page.context().storageState() });
  try {
    const other = await context.newPage();
    await other.goto('/groceries');
    const addItem = other.getByRole('form', { name: 'Add grocery item' });
    await addItem.getByLabel('Item', { exact: true }).fill(beans);
    await addItem.getByLabel('Quantity', { exact: true }).fill('1');
    await addItem.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: beans })).toContainText('1');

    await review.getByRole('button', { name: 'Add reviewed items' }).click();
    await expect(page.getByRole('status')).toContainText('now matches the grocery list');
    await expect(line.getByLabel('Quantity')).toHaveValue('4');
    await expect(line.getByRole('radio', { name: 'Skip this item' })).toBeChecked();
    await line.getByRole('radio', { name: 'Keep separate duplicate' }).check();
    await review.getByRole('button', { name: 'Add reviewed items' }).click();
    await expect(page.getByRole('status').filter({ hasText: /^Added 1 item and skipped 0\.$/ })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: beans })).toHaveCount(2);
    await expect(page.getByRole('article').filter({ hasText: beans }).filter({ hasText: '4 cups' })).toHaveCount(1);
  } finally { await context.close(); }
});

test('a shared meal becomes a household grocery task without exposing private notes', async ({ page, browser }, testInfo) => {
  const household = await groceryHousehold();
  const title = `Family grocery dinner ${testInfo.repeatEachIndex}`;
  const selected = `2 bags family lentils ${testInfo.repeatEachIndex}`;
  const unselected = `1 family carrot ${testInfo.repeatEachIndex}`;
  const note = `Private dinner note ${testInfo.repeatEachIndex}`;
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/meals?date=2099-06-02');
  await page.getByText('Add a meal', { exact: true }).click();
  const add = page.getByRole('form', { name: 'Add meal' });
  await add.getByLabel('Meal name').fill(title);
  await add.getByLabel('Ingredients').fill(`${selected}\n${unselected}`);
  await add.getByLabel('Private notes (optional)').fill(note);
  await add.getByLabel('Share on family display').check();
  await add.getByRole('button', { name: 'Save meal' }).click();
  const meal = page.getByRole('article').filter({ hasText: title });
  await expect(meal).toContainText(note);
  await meal.getByText('Add ingredients to groceries', { exact: true }).click();
  const ingredients = meal.getByRole('form', { name: `Add ingredients for ${title}` });
  await ingredients.getByLabel(selected, { exact: true }).check();
  await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
  const review = page.getByRole('region', { name: 'Review ingredients for groceries' });
  await expect(review.getByRole('group', { name: selected })).toContainText('Family-entered ingredients');
  await review.getByRole('button', { name: 'Add reviewed items' }).click();
  const parentItem = page.getByRole('article').filter({ hasText: selected });
  await expect(parentItem).toContainText('To buy');
  await expect(page.getByRole('article').filter({ hasText: unselected })).toHaveCount(0);

  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  try {
    const kid = await context.newPage();
    await signIn(kid, household.members['Sample Kid']);
    await expect(kid.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
    await kid.goto('/meals?date=2099-06-02');
    await expect(kid.getByRole('article').filter({ hasText: title })).toContainText(selected);
    expect(await kid.content()).not.toContain(note);
    await kid.goto('/groceries');
    const kidItem = kid.getByRole('article').filter({ hasText: selected });
    await expect(kidItem).toContainText('To buy');
    await expect(kid.getByRole('article').filter({ hasText: unselected })).toHaveCount(0);
    await kidItem.getByRole('button', { name: 'Mark bought' }).click();
    await showBought(kid);
    await expect(kidItem).toContainText('Bought');
    await page.reload();
    await showBought(page);
    await expect(parentItem).toContainText('Bought');
  } finally { await context.close(); }
});

test('meal ingredient selections survive delayed hydration and submit the selected lines', async ({ page, browser }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/meals?date=2099-07-01');
  await page.getByText('Add a meal', { exact: true }).click();
  const add = page.getByRole('form', { name: 'Add meal' });
  await add.getByLabel('Meal name').fill('Synthetic early ingredient meal');
  await add.getByLabel('Ingredients').fill('2 cups synthetic early rice\n1 synthetic early carrot');
  await add.getByRole('button', { name: 'Save meal' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Synthetic early ingredient meal' })).toBeVisible();
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const blocked = new Promise<void>(resolve => { requested = resolve; });
  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('meals'), async route => { requested(); await gate; await route.continue(); });
    await delayed.goto('/meals?date=2099-07-01', { waitUntil: 'commit' }); await blocked;
    await delayed.getByLabel('Jump to a date').fill('2099-07-02');
    const meal = delayed.getByRole('article').filter({ hasText: 'Synthetic early ingredient meal' });
    await meal.getByText('Add ingredients to groceries', { exact: true }).click();
    const ingredients = meal.getByRole('form', { name: 'Add ingredients for Synthetic early ingredient meal' });
    await ingredients.getByLabel('2 cups synthetic early rice').check();
    release(); await hydrated(delayed);
    await expect(delayed.getByLabel('Jump to a date')).toHaveValue('2099-07-02');
    expect(await delayed.getByLabel('Jump to a date').evaluate(element => new FormData((element as HTMLInputElement).form!).get('date'))).toBe('2099-07-02');
    await expect(ingredients).toBeVisible();
    expect(await ingredients.evaluate(element => new FormData(element as HTMLFormElement).getAll('ingredient'))).toEqual(['family:0']);
    await ingredients.getByRole('button', { name: 'Review selected ingredients' }).click();
    const review = delayed.getByRole('region', { name: 'Review ingredients for groceries' });
    const line = review.getByRole('group', { name: '2 cups synthetic early rice' });
    await expect(line.getByLabel('Item name')).toHaveValue('synthetic early rice');
    await expect(line.getByLabel('Quantity')).toHaveValue('2');
    await expect(line.getByLabel('Unit')).toHaveValue('cups');
    await review.getByRole('button', { name: 'Add reviewed items' }).click();
    await expect(delayed.getByRole('article').filter({ hasText: 'synthetic early rice' })).toContainText('2 cups');
  } finally { release(); await context.close(); }
});

test('grocery edits survive delayed hydration and are submitted', async ({ page, browser }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const blocked = new Promise<void>(resolve => { requested = resolve; });
  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('groceries'), async route => { requested(); await gate; await route.continue(); });
    await delayed.goto('/groceries', { waitUntil: 'commit' });
    await blocked;
    const add = delayed.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill('Synthetic early pears');
    await add.getByLabel('Quantity', { exact: true }).fill('3');
    await add.getByLabel('Unit', { exact: true }).fill('bags');
    release(); await hydrated(delayed);
    expect(await add.evaluate(element => Object.fromEntries(new FormData(element as HTMLFormElement)))).toMatchObject({ name: 'Synthetic early pears', quantity: '3', unit: 'bags' });
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(delayed.getByRole('article').filter({ hasText: 'Synthetic early pears' })).toContainText('3 bags');
  } finally { release(); await context.close(); }
});

test('a prefilled grocery edit and open disclosure survive delayed hydration', async ({ page, browser }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Synthetic prefilled rice');
  await add.getByLabel('Quantity', { exact: true }).fill('1');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Synthetic prefilled rice' })).toBeVisible();
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const blocked = new Promise<void>(resolve => { requested = resolve; });
  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('groceries'), async route => { requested(); await gate; await route.continue(); });
    await delayed.goto('/groceries', { waitUntil: 'commit' }); await blocked;
    const item = delayed.getByRole('article').filter({ hasText: 'Synthetic prefilled rice' });
    await item.getByText('Edit item', { exact: true }).click();
    const edit = item.getByRole('form', { name: 'Edit Synthetic prefilled rice' });
    await edit.getByLabel('Unit', { exact: true }).fill('bags');
    const quantity = edit.getByLabel('Quantity', { exact: true });
    await quantity.focus();
    await quantity.evaluate((input: HTMLInputElement) => input.select());
    release(); await hydrated(delayed);
    await delayed.keyboard.insertText('3');
    await expect(edit).toBeVisible();
    expect(await edit.evaluate(element => Object.fromEntries(new FormData(element as HTMLFormElement)))).toMatchObject({ name: 'Synthetic prefilled rice', quantity: '3', unit: 'bags' });
    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(item).toContainText('3 bags');
  } finally { release(); await context.close(); }
});

test('grocery routes enforce sessions and origin checks', async ({ page }) => {
  const household = await groceryHousehold();
  expect((await page.request.get('/groceries', { maxRedirects: 0 })).status()).toBe(303);
  await signIn(page, household.members['Sample Kid']);
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  const response = await page.request.post('/groceries?/add', { form: { name: 'Synthetic blocked', quantity: '1', unit: '' }, headers: { origin: 'https://other.example.test' } });
  expect(response.status()).toBe(403);
  const view = await page.goto('/groceries');
  expect(view?.headers()['cache-control']).toContain('no-store');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Synthetic kid item');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Synthetic kid item' })).toBeVisible();
});

test('the grocery data endpoint requires a session and never crosses households', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic endpoint oats ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(name);
  await add.getByLabel('Quantity', { exact: true }).fill('2');
  await add.getByRole('button', { name: 'Add item' }).click();
  const article = page.getByRole('article').filter({ hasText: name });
  await expect(article).toContainText('2');
  const origin = 'http://127.0.0.1:4173';

  const anonymous = await browser.newContext();
  try {
    const response = await anonymous.request.get(`${origin}/groceries/data`);
    expect(response.status()).toBe(401);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(await response.json()).toEqual({ error: 'unauthenticated' });
  } finally { await anonymous.close(); }

  const kidContext = await browser.newContext();
  try {
    await signInAs(kidContext, household.members['Sample Kid']);
    const response = await kidContext.request.get(`${origin}/groceries/data`);
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('no-store');
    const body = await response.json() as { items: Record<string, unknown>[] };
    const item = body.items.find(value => value.name === name);
    expect(item).toMatchObject({ name, quantity: '2', unit: '', completed: false });
    expect(Object.keys(item ?? {}).sort()).toEqual(['category', 'completed', 'id', 'name', 'quantity', 'unit', 'version']);
  } finally { await kidContext.close(); }

  const otherContext = await browser.newContext();
  try {
    const elsewhere = await freshHousehold({ members: [{ name: 'Other Parent', role: 'parent' }] });
    await signInAs(otherContext, elsewhere.members['Other Parent']);
    const response = await otherContext.request.get(`${origin}/groceries/data`);
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('no-store');
    const body = await response.json() as { items: { name: string }[] };
    expect(body.items.some(value => value.name === name)).toBe(false);
  } finally { await otherContext.close(); }
});

test('a disabled household member is denied grocery data instead of looking like a temporary outage', async ({ browser }) => {
  const household = await groceryHousehold();
  const origin = 'http://127.0.0.1:4173';
  const context = await browser.newContext();
  try {
    // signInAs expects the 401 a disabled member's sign-in gets.
    await signInAs(context, household.members['Disabled Grocery Member']);
    const response = await context.request.get(`${origin}/groceries/data`);
    expect(response.status()).toBe(401);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(await response.json()).toEqual({ error: 'unauthenticated' });
    expect((await context.request.get(`${origin}/groceries`, { maxRedirects: 0 })).status()).toBe(303);
  } finally { await context.close(); }
});

for (const javaScriptEnabled of [true, false]) test(`invalid grocery item can be corrected (JavaScript ${javaScriptEnabled ? 'on' : 'off'})`, async ({ page, browser }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  const context = await browser.newContext({ javaScriptEnabled, storageState: await page.context().storageState() });
  try {
    const view = await context.newPage();
    await view.goto('/groceries');
    const add = view.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill('   ');
    await add.getByLabel('Quantity', { exact: true }).fill('4');
    await add.getByRole('button', { name: 'Add item' }).click();
    const liveUpdates = view.getByRole('status').filter({ hasText: /^Updates paused while you edit\.$/ });
    if (javaScriptEnabled) await expect(liveUpdates).toBeVisible();
    else await expect(liveUpdates).toHaveCount(0);
    await expect(view.getByRole('status').filter({ hasText: /^Check the item name and details\.$/ })).toBeVisible();
    await expect(add.getByLabel('Quantity', { exact: true })).toHaveValue('4');
    await add.getByLabel('Item', { exact: true }).fill(`Synthetic corrected ${javaScriptEnabled}`);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(view.getByRole('article').filter({ hasText: `Synthetic corrected ${javaScriptEnabled}` })).toBeVisible();
  } finally { await context.close(); }
});

test('a stale edit does not overwrite another household session', async ({ page, browser }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Synthetic shared oats');
  await add.getByRole('button', { name: 'Add item' }).click();
  const item = page.getByRole('article').filter({ hasText: 'Synthetic shared oats' });
  await expect(item).toBeVisible();
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  try {
    const other = await context.newPage(); await other.goto('/groceries');
    const otherItem = other.getByRole('article').filter({ hasText: 'Synthetic shared oats' });
    await otherItem.getByText('Edit item', { exact: true }).click();
    const stale = otherItem.getByRole('form', { name: 'Edit Synthetic shared oats' });
    await stale.getByLabel('Quantity', { exact: true }).fill('3');
    await item.getByRole('button', { name: 'Mark bought' }).click();
    await showBought(page);
    await expect(item).toContainText('Bought');
    await stale.getByRole('button', { name: 'Save item' }).click();
    await expect(other.getByRole('status').filter({ hasText: 'This item could not be saved. It may have changed' })).toBeVisible();
    await expect(stale.getByLabel('Quantity', { exact: true })).toHaveValue('3');
    await stale.getByRole('button', { name: 'Save item' }).click();
    await expect(other.getByRole('status').filter({ hasText: 'This item could not be saved. It may have changed' })).toBeVisible();
    await other.reload();
    await showBought(other);
    await expect(otherItem).toContainText('Bought');
  } finally { await context.close(); }
});

test('a visible grocery list receives additions, completions and removals from another session', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = 'Synthetic live rye';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(name);
    await otherAdd.getByLabel('Quantity', { exact: true }).fill('2');
    await otherAdd.getByLabel('Unit', { exact: true }).fill('loaves');
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: name })).toContainText('2 loaves');
    const item = page.getByRole('article').filter({ hasText: name });
    await expect(item).toHaveCount(0);
    await page.evaluate(() => { (window as unknown as { __manualRefreshMarker?: boolean }).__manualRefreshMarker = true; });
    await page.getByRole('link', { name: 'Refresh list' }).click();
    await settle(page);
    await expect(item).toContainText('2 loaves');
    expect(await page.evaluate(() => (window as unknown as { __manualRefreshMarker?: boolean }).__manualRefreshMarker)).toBe(true);

    await other.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Mark bought' }).click();
    await showBought(other);
    await expect(other.getByRole('article').filter({ hasText: name })).toContainText('Bought');
    await page.clock.runFor(25_000);
    await showBought(page);
    await expect(item).toContainText('Bought');

    await other.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Remove item' }).click();
    await expect(other.getByRole('article').filter({ hasText: name })).toHaveCount(0);
    await page.clock.runFor(25_000);
    await expect(item).toHaveCount(0);
  } finally { await otherContext.close(); }
});

test('automatic updates pause for add and edit drafts and resume when editing ends', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic live pears';
  const oranges = 'Synthetic live oranges';
  const kiwis = 'Synthetic live kiwis';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByLabel('Quantity', { exact: true }).fill('2');
    await add.getByRole('button', { name: 'Add item' }).click();
    const baseItem = page.getByRole('article').filter({ hasText: base });
    await expect(baseItem).toContainText('2');

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(oranges);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: oranges })).toBeVisible();

    await add.getByLabel('Item', { exact: true }).fill('Synthetic draft plums');
    await add.getByLabel('Quantity', { exact: true }).fill('4');
    await page.getByRole('link', { name: 'Refresh list' }).click();
    await settle(page);
    await expect(page.getByRole('status').filter({ hasText: 'Finish or clear your changes before refreshing.' })).toBeVisible();
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: oranges })).toHaveCount(0);
    await expect(add.getByLabel('Item', { exact: true })).toHaveValue('Synthetic draft plums');
    await expect(add.getByLabel('Quantity', { exact: true })).toHaveValue('4');
    await expect(page.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();

    await add.getByLabel('Item', { exact: true }).fill('');
    await add.getByLabel('Quantity', { exact: true }).fill('');
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: oranges })).toBeVisible();

    await baseItem.getByText('Edit item', { exact: true }).click();
    const edit = baseItem.getByRole('form', { name: `Edit ${base}` });
    await edit.getByLabel('Quantity', { exact: true }).fill('7');
    await otherAdd.getByLabel('Item', { exact: true }).fill(kiwis);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: kiwis })).toBeVisible();
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: kiwis })).toHaveCount(0);
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('7');
    await expect(edit).toBeVisible();
    await page.getByRole('link', { name: 'Refresh list' }).click();
    await settle(page);
    await expect(page.getByRole('status').filter({ hasText: 'Finish or clear your changes before refreshing.' })).toBeVisible();

    await baseItem.getByText('Edit item', { exact: true }).click();
    await expect(edit).toBeHidden();
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: kiwis })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Live updates on.' })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('live updates stop while the tab is hidden and refresh when it becomes visible', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = 'Synthetic hidden plums';
  await signIn(page, household.members['Sample Parent']);
  await page.addInitScript(() => {
    const state = window as unknown as { __groceryHidden?: boolean; __setGroceryHidden?: (hidden: boolean) => void };
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state.__groceryHidden ? 'hidden' : 'visible' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => Boolean(state.__groceryHidden) });
    state.__setGroceryHidden = (hidden: boolean) => {
      state.__groceryHidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(name);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: name })).toBeVisible();

    await page.evaluate(() => (window as unknown as { __setGroceryHidden: (hidden: boolean) => void }).__setGroceryHidden(true));
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: name })).toHaveCount(0);

    await page.evaluate(() => (window as unknown as { __setGroceryHidden: (hidden: boolean) => void }).__setGroceryHidden(false));
    await expect(page.getByRole('article').filter({ hasText: name })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('leaving the page disposes the live refresh timer', async ({ page }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  let dataRequests = 0;
  page.on('request', request => { if (request.url().includes('/groceries/data')) dataRequests++; });
  await page.getByRole('link', { name: 'Back to home' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await hydrated(page);
  const requestsAfterNavigation = dataRequests;
  await page.clock.runFor(75_000);
  expect(dataRequests).toBe(requestsAfterNavigation);
});

test('live refresh does not start another request while one is still running', async ({ page }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  let requests = 0;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let started!: () => void;
  const firstStarted = new Promise<void>(resolve => { started = resolve; });
  await page.route('**/groceries/data', async route => {
    requests++;
    if (requests === 1) { started(); await gate; }
    await route.continue();
  });
  await page.clock.runFor(25_000);
  await firstStarted;
  expect(requests).toBe(1);
  await page.clock.runFor(5_000);
  expect(requests).toBe(1);
  const completed = page.waitForResponse(response => response.url().includes('/groceries/data'));
  release();
  await completed;
  await expect(page.getByText('Live updates on.')).toBeVisible();
  await page.clock.runFor(25_000);
  await expect.poll(() => requests).toBe(2);
});

test('an edit typed during a slow refresh survives the arriving server data', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic live oat bread';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByRole('button', { name: 'Add item' }).click();
    const baseItem = page.getByRole('article').filter({ hasText: base });
    await expect(baseItem).toBeVisible();
    await baseItem.getByText('Edit item', { exact: true }).click();
    const edit = baseItem.getByRole('form', { name: `Edit ${base}` });

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherItem = other.getByRole('article').filter({ hasText: base });
    await otherItem.getByText('Edit item', { exact: true }).click();
    const otherEdit = otherItem.getByRole('form', { name: `Edit ${base}` });

    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let started!: () => void;
    const firstStarted = new Promise<void>(resolve => { started = resolve; });
    await page.route('**/groceries/data', async route => {
      started();
      await gate;
      await route.continue();
    });
    await page.clock.runFor(25_000);
    await firstStarted;
    await edit.getByLabel('Quantity', { exact: true }).fill('7');
    await otherEdit.getByLabel('Quantity', { exact: true }).fill('5');
    await otherEdit.getByRole('button', { name: 'Save item' }).click();
    await expect(otherItem).toContainText('5');
    release();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('7');
    await expect(edit).toBeVisible();

    await baseItem.getByText('Edit item', { exact: true }).click();
    await expect(edit).toBeHidden();
    await baseItem.getByText('Edit item', { exact: true }).click();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('5');
  } finally { await otherContext.close(); }
});

test('an unreachable server while the browser is online keeps the current list and recovers', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic outage beans';
  const remote = 'Synthetic outage rice';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
    await expect(page.getByText('Live updates on.')).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(remote);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: remote })).toBeVisible();

    let serverReachable = false;
    await page.route('**/groceries/data', route => serverReachable ? route.continue() : route.abort('failed'));
    await page.clock.runFor(25_000);
    await expect(page.getByRole('status').filter({ hasText: 'Unable to refresh right now.' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toHaveCount(0);
    await expect(page.getByText('Live updates on.')).toHaveCount(0);

    serverReachable = true;
    await page.clock.runFor(25_000);
    await expect(page.getByRole('status').filter({ hasText: 'Live updates on.' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('a temporary 503 keeps the current list and recovers on the next refresh', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic 503 oats';
  const remote = 'Synthetic 503 plums';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
    await expect(page.getByText('Live updates on.')).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(remote);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: remote })).toBeVisible();

    let unavailable = true;
    await page.route('**/groceries/data', route => unavailable
      ? route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"unavailable"}' })
      : route.continue());
    await page.clock.runFor(25_000);
    await expect(page.getByRole('status').filter({ hasText: 'Unable to refresh right now.' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toHaveCount(0);

    unavailable = false;
    await page.clock.runFor(25_000);
    await expect(page.getByRole('status').filter({ hasText: 'Live updates on.' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('a refresh that exceeds its time limit keeps the current list', async ({ page }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Synthetic timeout bread');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Synthetic timeout bread' })).toBeVisible();
  await expect(page.getByText('Live updates on.')).toBeVisible();

  let release!: () => void;
  const stalled = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/groceries/data', async route => {
    await stalled;
    await route.abort('failed').catch(() => {});
  });
  await page.clock.runFor(25_000);
  await page.clock.runFor(8_000);
  await expect(page.getByRole('status').filter({ hasText: 'Unable to refresh right now.' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'Synthetic timeout bread' })).toBeVisible();
  release();
});

test('repeated failed refreshes keep the list without reloading and recover once', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic repeated outage beans';
  const remote = 'Synthetic repeated outage rice';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
    await page.evaluate(() => { (window as unknown as { __outageMarker?: boolean }).__outageMarker = true; });

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(remote);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: remote })).toBeVisible();

    let requests = 0;
    await page.route('**/groceries/data', route => { requests++; return route.abort('failed'); });
    for (let attempt = 1; attempt <= 3; attempt++) {
      await page.clock.runFor(25_000);
      await expect.poll(() => requests).toBe(attempt);
      await expect(page.getByRole('status').filter({ hasText: 'Unable to refresh right now.' })).toBeVisible();
      await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
      await expect(page.getByRole('article').filter({ hasText: remote })).toHaveCount(0);
    }
    expect(await page.evaluate(() => (window as unknown as { __outageMarker?: boolean }).__outageMarker)).toBe(true);
    await expect(page.getByText('Live updates on.')).toHaveCount(0);

    await page.unroute('**/groceries/data');
    await page.clock.runFor(25_000);
    await expect(page.getByRole('status').filter({ hasText: 'Live updates on.' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __outageMarker?: boolean }).__outageMarker)).toBe(true);
  } finally { await otherContext.close(); }
});

test('a remote removal of an open but unedited item explains the conflict before saving', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic clean conflict beans';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByLabel('Quantity', { exact: true }).fill('2');
    await add.getByRole('button', { name: 'Add item' }).click();
    const item = page.getByRole('article').filter({ hasText: base });
    await expect(item).toContainText('2');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    await item.getByText('Edit item', { exact: true }).click();
    const edit = item.getByRole('form', { name: `Edit ${base}` });
    await expect(edit).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    await other.getByRole('article').filter({ hasText: base }).getByRole('button', { name: 'Remove item' }).click();
    await expect(other.getByRole('article').filter({ hasText: base })).toHaveCount(0);

    await page.clock.runFor(25_000);
    await expect(item).toBeVisible();
    await expect(edit).toBeVisible();
    await expect(item.getByRole('status')).toContainText('removed in another session');
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('2');
  } finally { await otherContext.close(); }
});

test('a remote removal keeps the open edit draft and explains the conflict', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic conflicted beans';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByLabel('Quantity', { exact: true }).fill('2');
    await add.getByRole('button', { name: 'Add item' }).click();
    const item = page.getByRole('article').filter({ hasText: base });
    await expect(item).toContainText('2');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    await item.getByText('Edit item', { exact: true }).click();
    const edit = item.getByRole('form', { name: `Edit ${base}` });
    await edit.getByLabel('Quantity', { exact: true }).fill('7');

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    await other.getByRole('article').filter({ hasText: base }).getByRole('button', { name: 'Remove item' }).click();
    await expect(other.getByRole('article').filter({ hasText: base })).toHaveCount(0);

    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'may have changed' })).toBeVisible();
    await expect(edit).toBeVisible();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('7');
    await expect(item.getByRole('status')).toContainText('removed in another session');
  } finally { await otherContext.close(); }
});

test('a forbidden refresh clears the list and stops protected updates', async ({ page }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Synthetic forbidden squash');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Synthetic forbidden squash' })).toBeVisible();
  await expect(page.getByText('Live updates on.')).toBeVisible();

  let requests = 0;
  await page.route('**/groceries/data', route => {
    requests++;
    return route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"forbidden"}' });
  });
  await page.clock.runFor(25_000);
  await expect(page.getByRole('status').filter({ hasText: 'no longer have access' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'Synthetic forbidden squash' })).toHaveCount(0);
  await page.clock.runFor(75_000);
  expect(requests).toBe(1);
});

test('losing access does not restore an item retained for a failed edit', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic access leak oats ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState() });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(name);
    await add.getByLabel('Quantity', { exact: true }).fill('2');
    await add.getByRole('button', { name: 'Add item' }).click();
    const item = page.getByRole('article').filter({ hasText: name });
    await expect(item).toContainText('2');

    await item.getByText('Edit item', { exact: true }).click();
    const edit = item.getByRole('form', { name: `Edit ${name}` });
    await edit.getByLabel('Quantity', { exact: true }).fill('7');

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    await other.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Mark bought' }).click();
    await showBought(other);
    await expect(other.getByRole('article').filter({ hasText: name })).toContainText('Bought');

    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'This item could not be saved.' })).toBeVisible();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('7');
    await expect(page.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();

    // Closing the failed edit clears the draft pause, but the recovery values
    // remain in the page's form prop. A later access denial must not re-add it.
    await item.getByText('Edit item', { exact: true }).click();
    await expect(edit).toBeHidden();

    let requests = 0;
    await page.route('**/groceries/data', route => {
      requests++;
      return route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"forbidden"}' });
    });
    await page.clock.runFor(25_000);
    await expect(page.getByRole('status').filter({ hasText: 'no longer have access' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: name })).toHaveCount(0);
    expect(requests).toBe(1);
  } finally { await otherContext.close(); }
});

test('a closed failed edit does not restore a remotely removed item', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic closed recovery oats ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState() });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(name);
    await add.getByLabel('Quantity', { exact: true }).fill('2');
    await add.getByRole('button', { name: 'Add item' }).click();
    const item = page.getByRole('article').filter({ hasText: name });
    await expect(item).toContainText('2');

    await item.getByText('Edit item', { exact: true }).click();
    const edit = item.getByRole('form', { name: `Edit ${name}` });
    await edit.getByLabel('Quantity', { exact: true }).fill('7');

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherItem = other.getByRole('article').filter({ hasText: name });
    await otherItem.getByRole('button', { name: 'Mark bought' }).click();
    await showBought(other);
    await expect(otherItem).toContainText('Bought');

    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'This item could not be saved.' })).toBeVisible();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('7');
    await expect(page.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();

    await item.getByText('Edit item', { exact: true }).click();
    await expect(edit).toBeHidden();

    await otherItem.getByRole('button', { name: 'Remove item' }).click();
    await expect(other.getByRole('article').filter({ hasText: name })).toHaveCount(0);

    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: name })).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'Live updates on.' })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('a reopened failed edit keeps updates paused until corrected', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic recovery reopen oats ${Date.now()}`;
  const remote = `Synthetic recovery reopen rice ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState() });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(name);
    await add.getByLabel('Quantity', { exact: true }).fill('2');
    await add.getByRole('button', { name: 'Add item' }).click();
    const item = page.getByRole('article').filter({ hasText: name });
    await expect(item).toContainText('2');

    await item.getByText('Edit item', { exact: true }).click();
    const edit = item.getByRole('form', { name: `Edit ${name}` });
    await edit.getByLabel('Item', { exact: true }).fill('   ');
    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'This item could not be saved.' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();

    await item.getByText('Edit item', { exact: true }).click();
    await expect(edit).toBeHidden();
    await item.getByText('Edit item', { exact: true }).click();
    await expect(edit).toBeVisible();
    await expect(edit.getByLabel('Item', { exact: true })).toHaveValue('   ');
    await expect(page.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(remote);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: remote })).toBeVisible();

    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: remote })).toHaveCount(0);

    await edit.getByLabel('Item', { exact: true }).fill(name);
    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('article').filter({ hasText: remote })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Live updates on.' })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('a manual refresh while the browser reports offline shows the outage state', async ({ page }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
  });
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  await page.getByRole('link', { name: 'Refresh list' }).click();
  await settle(page);
  await expect(page.getByRole('status').filter({ hasText: 'Unable to refresh right now.' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'You appear to be offline.' })).toBeVisible();
  await expect(page.getByText('Live updates on.')).toHaveCount(0);
});

test('the Refresh list link performs a full reload after access is lost', async ({ page }) => {
  const household = await groceryHousehold();
  const item = 'Synthetic access fallback oats';
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(item);
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: item })).toBeVisible();
  await expect(page.getByText('Live updates on.')).toBeVisible();

  await page.route('**/groceries/data', route => route.fulfill({ status: 403, contentType: 'application/json', body: '{"error":"forbidden"}' }));
  await page.clock.runFor(25_000);
  await expect(page.getByRole('status').filter({ hasText: 'no longer have access' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: item })).toHaveCount(0);
  await page.evaluate(() => { (window as unknown as { __accessFallbackMarker?: boolean }).__accessFallbackMarker = true; });

  await page.getByRole('link', { name: 'Refresh list' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Grocery list' })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: item })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __accessFallbackMarker?: boolean }).__accessFallbackMarker)).toBeUndefined();
});

test('an HTML sign-in response is treated as an expired session', async ({ page }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  await page.route('**/groceries/data', route => route.fulfill({ status: 303, headers: { location: '/sign-in' } }));
  await page.clock.runFor(25_000);
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('a failed refresh keeps the current list visible and recovers automatically', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic recovery beans';
  const remote = 'Synthetic recovery rice';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(remote);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: remote })).toBeVisible();

    await page.context().setOffline(true);
    await page.clock.runFor(25_000);
    await expect(page.getByRole('status').filter({ hasText: 'Unable to refresh right now.' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toHaveCount(0);

    await page.context().setOffline(false);
    await expect(page.getByRole('status').filter({ hasText: 'Live updates on.' })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('an expired session returns to sign in instead of showing a stale live list', async ({ page }) => {
  const household = await groceryHousehold();
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  await page.context().clearCookies();
  await page.clock.runFor(25_000);
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('automatic updates can be paused and resumed', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = 'Synthetic paused lentils';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    await page.getByRole('button', { name: 'Pause automatic updates' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Automatic updates paused.' })).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(name);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: name })).toBeVisible();
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: name })).toHaveCount(0);

    await page.getByRole('button', { name: 'Resume automatic updates' }).click();
    await expect(page.getByRole('article').filter({ hasText: name })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('a refresh keeps the reading position and focus stable', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const base = 'Synthetic scroll lentils';
  const remote = 'Synthetic scroll rice';
  const later = 'Synthetic scroll oats';
  await signIn(page, household.members['Sample Parent']);
  await page.setViewportSize({ width: 375, height: 300 });
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 300 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill(base);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: base })).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(remote);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: remote })).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 200));
    const scrollPosition = await page.evaluate(() => window.scrollY);
    expect(scrollPosition).toBeGreaterThan(0);
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: remote })).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollPosition);

    await add.getByLabel('Item', { exact: true }).focus();
    await otherAdd.getByLabel('Item', { exact: true }).fill(later);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: later })).toBeVisible();
    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: later })).toBeVisible();
    await expect(add.getByLabel('Item', { exact: true })).toBeFocused();
  } finally { await otherContext.close(); }
});

test('validation recovery keeps entered values and pauses refresh until corrected', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const remote = 'Synthetic recovery squash';
  const corrected = 'Synthetic corrected squash';
  await signIn(page, household.members['Sample Parent']);
  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    await page.clock.install();
    await page.goto('/groceries');
    await expect(page.getByText('Live updates on.')).toBeVisible();
    const add = page.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill('   ');
    await add.getByLabel('Quantity', { exact: true }).fill('4');
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Check the item name' })).toBeVisible();

    const other = await otherContext.newPage();
    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(remote);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(other.getByRole('article').filter({ hasText: remote })).toBeVisible();

    await page.clock.runFor(25_000);
    await expect(page.getByRole('article').filter({ hasText: remote })).toHaveCount(0);
    await expect(add.getByLabel('Quantity', { exact: true })).toHaveValue('4');
    await expect(page.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();

    await add.getByLabel('Item', { exact: true }).fill(corrected);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: corrected })).toBeVisible();
    await expect(page.getByRole('article').filter({ hasText: remote })).toBeVisible();
  } finally { await otherContext.close(); }
});

test('a parent separates shopping items, reviews Bought, and clears reviewed rows', async ({ page }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const apples = `Synthetic shopping apples ${stamp}`;
  const bread = `Synthetic shopping bread ${stamp}`;
  await page.setViewportSize({ width: 375, height: 812 });
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  for (const item of [{ name: apples, quantity: '2', unit: 'bags' }, { name: bread, quantity: '1', unit: 'loaf' }]) {
    await add.getByLabel('Item', { exact: true }).fill(item.name);
    await add.getByLabel('Quantity', { exact: true }).fill(item.quantity);
    await add.getByLabel('Unit', { exact: true }).fill(item.unit);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: item.name })).toContainText(item.quantity);
  }
  await expect(page.getByText('2 items to buy', { exact: true })).toBeVisible();
  const boughtSection = page.locator('details[data-grocery-group="bought"]');
  await expect(boughtSection.locator(':scope > summary')).toContainText('Bought');
  await expect(boughtSection.locator(':scope > summary')).toContainText(/0/);
  expect(await boughtSection.evaluate(element => (element as HTMLDetailsElement).open)).toBe(false);

  await page.getByRole('article').filter({ hasText: bread }).getByRole('button', { name: 'Mark bought' }).click();
  await expect(page.getByText('1 item to buy', { exact: true })).toBeVisible();
  await expect(boughtSection.locator(':scope > summary')).toContainText(/1/);
  await expect(page.getByRole('article').filter({ hasText: bread })).toHaveCount(0);
  expect(await boughtSection.locator('article').filter({ hasText: bread }).count()).toBe(1);

  await boughtSection.locator(':scope > summary').click();
  const boughtBread = page.getByRole('article').filter({ hasText: bread });
  await expect(boughtBread).toContainText('Bought');
  await boughtSection.locator(':scope > summary').click();
  await expect(page.getByRole('article').filter({ hasText: bread })).toHaveCount(0);
  await boughtSection.locator(':scope > summary').click();
  await expect(boughtBread).toBeVisible();

  await boughtBread.getByRole('button', { name: 'Mark to buy' }).click();
  await expect(page.getByText('2 items to buy', { exact: true })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: bread })).toContainText('To buy');
  await page.getByRole('article').filter({ hasText: bread }).getByRole('button', { name: 'Mark bought' }).click();
  await showBought(page);
  await expect(page.getByRole('article').filter({ hasText: bread })).toContainText('Bought');

  await page.getByText('Clear bought items…', { exact: true }).click();
  const clear = page.getByRole('form', { name: 'Clear bought items' });
  await expect(clear).toContainText('permanently removes these 1 bought record');
  await expect(clear).toContainText('there is no undo');
  await clear.getByRole('button', { name: 'Clear 1 bought item' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cleared 1 bought item.' })).toBeVisible();
  await expect(page.getByText('1 item to buy', { exact: true })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: apples })).toContainText('To buy');

  await showBought(page);
  await expect(page.getByText('No bought items right now.')).toBeVisible();
  await expect(page.locator('details[data-grocery-group="bought"] > summary')).toContainText(/0/);
  await expect(page.getByText('Clear bought items…', { exact: true })).toHaveCount(0);
});

test('a child sees no bulk clear and a direct child or disabled-member request is rejected', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic child bought ${Date.now()}`;
  await signIn(page, household.members['Sample Kid']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(name);
  await add.getByRole('button', { name: 'Add item' }).click();
  await page.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Mark bought' }).click();
  await showBought(page);
  await expect(page.getByRole('article').filter({ hasText: name })).toContainText('Bought');
  await expect(page.getByText('Clear bought items…', { exact: true })).toHaveCount(0);

  const origin = 'http://127.0.0.1:4173';
  const childResponse = await page.request.post(`${origin}/groceries?/clearBought`, {
    form: { id: 'synthetic-forged', version: '1' },
    headers: { origin }
  });
  expect(childResponse.status()).toBe(403);

  const disabledContext = await browser.newContext();
  try {
    // signInAs expects the 401 a disabled member's sign-in gets.
    await signInAs(disabledContext, household.members['Disabled Grocery Member']);
    const response = await disabledContext.request.post(`${origin}/groceries?/clearBought`, {
      form: { id: 'synthetic-forged', version: '1' },
      headers: { origin, accept: 'application/json', 'x-sveltekit-action': 'true' }
    });
    expect(await response.json()).toMatchObject({ type: 'redirect', status: 303, location: '/sign-in' });
  } finally { await disabledContext.close(); }
});

test('a concurrent bought change rejects the whole clear and a later addition survives', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const first = `Synthetic race first ${stamp}`;
  const second = `Synthetic race second ${stamp}`;
  const later = `Synthetic race later ${stamp}`;
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  for (const name of [first, second]) {
    await add.getByLabel('Item', { exact: true }).fill(name);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: name })).toBeVisible();
  }
  for (const name of [first, second]) {
    await page.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Mark bought' }).click();
    await expect(page.getByRole('article').filter({ hasText: name })).toHaveCount(0);
  }
  await showBought(page);
  await expect(page.getByRole('article').filter({ hasText: first })).toContainText('Bought');

  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    const other = await otherContext.newPage();
    await other.goto('/groceries');
    await showBought(other);
    await other.getByRole('article').filter({ hasText: first }).getByRole('button', { name: 'Mark to buy' }).click();
    await expect(other.getByText('1 item to buy', { exact: true })).toBeVisible();

    await page.getByText('Clear bought items…', { exact: true }).click();
    await page.getByRole('form', { name: 'Clear bought items' }).getByRole('button', { name: 'Clear 2 bought items' }).click();
    await expect(page.getByRole('alert')).toContainText('changed in another session');
    await expect(page.getByRole('alert')).toContainText('Nothing was cleared');
    await expect(page.getByRole('article').filter({ hasText: first })).toContainText('To buy');
    await showBought(page);
    await expect(page.getByRole('article').filter({ hasText: second })).toContainText('Bought');

    await other.goto('/groceries');
    const otherAdd = other.getByRole('form', { name: 'Add grocery item' });
    await otherAdd.getByLabel('Item', { exact: true }).fill(later);
    await otherAdd.getByRole('button', { name: 'Add item' }).click();
    await other.getByRole('article').filter({ hasText: later }).getByRole('button', { name: 'Mark bought' }).click();
    await showBought(other);
    await expect(other.getByRole('article').filter({ hasText: later })).toContainText('Bought');

    await page.getByText('Clear bought items…', { exact: true }).click();
    await page.getByRole('form', { name: 'Clear bought items' }).getByRole('button', { name: 'Clear 1 bought item' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Cleared 1 bought item.' })).toBeVisible();

    await other.getByRole('link', { name: 'Refresh list' }).click();
    await settle(other);
    await showBought(other);
    await expect(other.getByRole('article').filter({ hasText: later })).toContainText('Bought');
    await expect(other.getByRole('article').filter({ hasText: second })).toHaveCount(0);

    await page.getByRole('link', { name: 'Refresh list' }).click();
    await settle(page);
    await showBought(page);
    await expect(page.getByRole('article').filter({ hasText: later })).toContainText('Bought');
    await expect(page.getByRole('article').filter({ hasText: second })).toHaveCount(0);
  } finally { await otherContext.close(); }
});

test('a failed edit inside Bought stays visible and recoverable', async ({ page }) => {
  const household = await groceryHousehold();
  const name = `Synthetic bought failed edit ${Date.now()}`;
  const corrected = `${name} corrected`;
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(name);
  await add.getByRole('button', { name: 'Add item' }).click();
  await page.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Mark bought' }).click();
  await showBought(page);
  const item = page.getByRole('article').filter({ hasText: name });
  await item.getByText('Edit item', { exact: true }).click();
  const edit = item.getByRole('form', { name: `Edit ${name}` });
  await edit.getByLabel('Item', { exact: true }).fill('   ');
  await edit.getByRole('button', { name: 'Save item' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'This item could not be saved.' })).toBeVisible();

  const boughtSection = page.locator('details[data-grocery-group="bought"]');
  expect(await boughtSection.evaluate(element => (element as HTMLDetailsElement).open)).toBe(true);
  await expect(edit).toBeVisible();
  await expect(edit.getByLabel('Item', { exact: true })).toHaveValue('   ');
  await edit.getByLabel('Item', { exact: true }).fill(corrected);
  await edit.getByRole('button', { name: 'Save item' }).click();
  await showBought(page);
  await expect(page.getByRole('article').filter({ hasText: corrected })).toContainText('Bought');
});

test('a background completion change does not move an open edit form', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic pinned edit ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(name);
  await add.getByRole('button', { name: 'Add item' }).click();
  const item = page.getByRole('article').filter({ hasText: name });
  await expect(item).toBeVisible();
  await item.getByText('Edit item', { exact: true }).click();
  const edit = item.getByRole('form', { name: `Edit ${name}` });
  const quantity = edit.getByLabel('Quantity', { exact: true });
  await quantity.focus();

  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    const other = await otherContext.newPage();
    await other.goto('/groceries');
    await other.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Mark bought' }).click();
    await showBought(other);
    await expect(other.getByRole('article').filter({ hasText: name })).toContainText('Bought');

    await page.clock.runFor(25_000);
    const toBuy = page.locator('section[aria-labelledby="to-buy-heading"]');
    await expect(toBuy.getByRole('article').filter({ hasText: name })).toBeVisible();
    await expect(edit).toBeVisible();
    await expect(quantity).toBeFocused();

    await item.getByText('Edit item', { exact: true }).click();
    await expect(edit).toBeHidden();
    await expect(toBuy.getByRole('article').filter({ hasText: name })).toHaveCount(0);
    await showBought(page);
    await expect(page.getByRole('article').filter({ hasText: name })).toContainText('Bought');
  } finally { await otherContext.close(); }
});

test('a remote clear keeps an open edit until saving hits the stale-version conflict', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic clear edit conflict ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  await page.clock.install();
  await page.goto('/groceries');
  await expect(page.getByText('Live updates on.')).toBeVisible();
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(name);
  await add.getByLabel('Quantity', { exact: true }).fill('2');
  await add.getByRole('button', { name: 'Add item' }).click();
  await page.getByRole('article').filter({ hasText: name }).getByRole('button', { name: 'Mark bought' }).click();
  await showBought(page);
  const item = page.getByRole('article').filter({ hasText: name });
  await item.getByText('Edit item', { exact: true }).click();
  const edit = item.getByRole('form', { name: `Edit ${name}` });
  await expect(edit).toBeVisible();

  const otherContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    const other = await otherContext.newPage();
    await other.goto('/groceries');
    await showBought(other);
    await other.getByText('Clear bought items…', { exact: true }).click();
    await other.getByRole('form', { name: 'Clear bought items' }).getByRole('button', { name: 'Clear 1 bought item' }).click();
    await expect(other.getByRole('status').filter({ hasText: 'Cleared 1 bought item.' })).toBeVisible();

    await page.clock.runFor(25_000);
    await expect(item).toBeVisible();
    await expect(edit).toBeVisible();
    await expect(item.getByRole('status')).toContainText('removed in another session');

    await edit.getByLabel('Quantity', { exact: true }).fill('7');
    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'This item could not be saved.' })).toBeVisible();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('7');
  } finally { await otherContext.close(); }
});

test('clearing bought items requires native confirmation and works without JavaScript', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const apples = `Synthetic native clear apples ${stamp}`;
  const bread = `Synthetic native clear bread ${stamp}`;
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  for (const name of [apples, bread]) {
    await add.getByLabel('Item', { exact: true }).fill(name);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: name })).toBeVisible();
  }
  await page.getByRole('article').filter({ hasText: bread }).getByRole('button', { name: 'Mark bought' }).click();

  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    const native = await context.newPage();
    await native.goto('/groceries');
    const bought = native.locator('details[data-grocery-group="bought"]');
    await bought.locator(':scope > summary').click();
    await expect(native.getByRole('article').filter({ hasText: bread })).toContainText('Bought');
    await native.getByText('Clear bought items…', { exact: true }).click();
    const clear = native.getByRole('form', { name: 'Clear bought items' });
    await expect(clear).toContainText('there is no undo');
    await clear.getByRole('button', { name: 'Clear 1 bought item' }).click();
    await expect(native.getByRole('status').filter({ hasText: 'Cleared 1 bought item.' })).toBeVisible();
    await expect(native.getByRole('article').filter({ hasText: apples })).toContainText('To buy');
    await bought.locator(':scope > summary').click();
    await expect(native.getByText('No bought items right now.')).toBeVisible();
  } finally { await context.close(); }
});

test('a Bought section opened before hydration stays usable', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const stamp = Date.now();
  const apples = `Synthetic hydrated clear apples ${stamp}`;
  const bread = `Synthetic hydrated clear bread ${stamp}`;
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  for (const name of [apples, bread]) {
    await add.getByLabel('Item', { exact: true }).fill(name);
    await add.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: name })).toBeVisible();
  }
  await page.getByRole('article').filter({ hasText: bread }).getByRole('button', { name: 'Mark bought' }).click();

  const context = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const blocked = new Promise<void>(resolve => { requested = resolve; });
  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('groceries'), async route => { requested(); await gate; await route.continue(); });
    await delayed.goto('/groceries', { waitUntil: 'commit' });
    await blocked;
    const bought = delayed.locator('details[data-grocery-group="bought"]');
    await bought.locator(':scope > summary').click();
    await delayed.getByText('Clear bought items…', { exact: true }).click();
    await expect(delayed.getByRole('form', { name: 'Clear bought items' })).toBeVisible();
    release();
    await hydrated(delayed);
    expect(await bought.evaluate(element => (element as HTMLDetailsElement).open)).toBe(true);
    const clear = delayed.getByRole('form', { name: 'Clear bought items' });
    await expect(clear).toBeVisible();
    await clear.getByRole('button', { name: 'Clear 1 bought item' }).click();
    await expect(delayed.getByRole('status').filter({ hasText: 'Cleared 1 bought item.' })).toBeVisible();
    await expect(delayed.getByRole('article').filter({ hasText: apples })).toContainText('To buy');
  } finally { release(); await context.close(); }
});

test('an edit made before hydration pauses live refresh and preserves the original version for conflict detection', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic prehydration edit ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(name);
  await add.getByLabel('Quantity', { exact: true }).fill('1');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: name })).toContainText('1');

  const delayedContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  let release!: () => void, requested!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const blocked = new Promise<void>(resolve => { requested = resolve; });
  try {
    const delayed = await delayedContext.newPage();
    await delayed.clock.install();
    await delayed.route(pageModule('groceries'), async route => { requested(); await gate; await route.continue(); });
    await delayed.goto('/groceries', { waitUntil: 'commit' });
    await blocked;
    const item = delayed.getByRole('article').filter({ hasText: name });
    await item.getByText('Edit item', { exact: true }).click();
    const edit = item.getByRole('form', { name: `Edit ${name}` });
    await edit.getByLabel('Quantity', { exact: true }).fill('9');
    const initialVersion = await edit.locator('input[name="version"]').inputValue();
    release();
    await hydrated(delayed);
    await expect(delayed.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();

    // Concurrent edit in the original session advances version on the server.
    const otherItem = page.getByRole('article').filter({ hasText: name });
    await otherItem.getByText('Edit item', { exact: true }).click();
    const otherEdit = otherItem.getByRole('form', { name: `Edit ${name}` });
    await otherEdit.getByLabel('Quantity', { exact: true }).fill('5');
    await otherEdit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('article').filter({ hasText: name })).toContainText('5');

    await delayed.clock.runFor(25_000);
    expect(await edit.locator('input[name="version"]').inputValue()).toBe(initialVersion);
    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(delayed.getByRole('status').filter({ hasText: 'This item could not be saved.' })).toBeVisible();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('9');
    await expect(delayed.getByRole('article').filter({ hasText: name })).toContainText('5');
  } finally { release(); await delayedContext.close(); }
});

test('starting an edit during an in-flight refresh keeps the original version and rejects stale saves', async ({ page, browser }) => {
  const household = await groceryHousehold();
  const name = `Synthetic inflight edit ${Date.now()}`;
  await signIn(page, household.members['Sample Parent']);
  await page.goto('/groceries');
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill(name);
  await add.getByLabel('Quantity', { exact: true }).fill('2');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: name })).toContainText('2');

  const liveContext = await browser.newContext({ storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  let releaseData!: () => void, dataRequested!: () => void;
  const dataGate = new Promise<void>(resolve => { releaseData = resolve; });
  const dataSeen = new Promise<void>(resolve => { dataRequested = resolve; });
  try {
    const live = await liveContext.newPage();
    await live.clock.install();
    await live.goto('/groceries');
    await expect(live.getByText('Live updates on.')).toBeVisible();
    const item = live.getByRole('article').filter({ hasText: name });
    const edit = item.getByRole('form', { name: `Edit ${name}` });
    const initialVersion = await item.locator('form[data-grocery-edit] input[name="version"]').inputValue();

    // Another session updates the item to version + 1.
    const otherItem = page.getByRole('article').filter({ hasText: name });
    await otherItem.getByText('Edit item', { exact: true }).click();
    const otherEdit = otherItem.getByRole('form', { name: `Edit ${name}` });
    await otherEdit.getByLabel('Quantity', { exact: true }).fill('6');
    await otherEdit.getByRole('button', { name: 'Save item' }).click();
    await expect(page.getByRole('article').filter({ hasText: name })).toContainText('6');

    await live.route('**/groceries/data', async route => {
      dataRequested();
      await dataGate;
      await route.continue();
    });

    // Kick off the background poll while not editing, then start editing while fetch is in flight.
    const arrived = live.waitForResponse(response => response.url().includes('/groceries/data') && response.status() === 200);
    await live.clock.runFor(25_000);
    await dataSeen;
    await item.getByText('Edit item', { exact: true }).click();
    await edit.getByLabel('Quantity', { exact: true }).fill('8');
    releaseData();
    await arrived;

    await expect(live.getByRole('status').filter({ hasText: 'Updates paused while you edit.' })).toBeVisible();
    await expect(live.getByRole('status').filter({ hasText: 'Unable to refresh right now.' })).toHaveCount(0);
    await expect(item).toContainText('6');
    expect(await edit.locator('input[name="version"]').inputValue()).toBe(initialVersion);

    await edit.getByRole('button', { name: 'Save item' }).click();
    await expect(live.getByRole('status').filter({ hasText: 'This item could not be saved.' })).toBeVisible();
    await expect(edit.getByLabel('Quantity', { exact: true })).toHaveValue('8');
    await expect(live.getByRole('article').filter({ hasText: name })).toContainText('6');
  } finally { releaseData(); await liveContext.close(); }
});

for (const javaScriptEnabled of [true, false]) {
  test(`changing the item name after a duplicate warning submits without checking duplicate confirmation (JavaScript ${javaScriptEnabled ? 'on' : 'off'})`, async ({ page, browser }) => {
    const household = await groceryHousehold();
    const stamp = `${javaScriptEnabled ? 'js' : 'nojs'}-${Date.now()}`;
    const existing = `Synthetic dup apples ${stamp}`;
    const different = `Synthetic dup bananas ${stamp}`;
    await signIn(page, household.members['Sample Parent']);
    await page.goto('/groceries');
    const setupAdd = page.getByRole('form', { name: 'Add grocery item' });
    await setupAdd.getByLabel('Item', { exact: true }).fill(existing);
    await setupAdd.getByRole('button', { name: 'Add item' }).click();
    await expect(page.getByRole('article').filter({ hasText: existing })).toBeVisible();

    const context = await browser.newContext({ javaScriptEnabled, storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
    try {
      const view = await context.newPage();
      await view.goto('/groceries');
      const add = view.getByRole('form', { name: 'Add grocery item' });
      await add.getByLabel('Item', { exact: true }).fill(existing);
      await add.getByRole('button', { name: 'Add item' }).click();
      await expect(view.getByRole('status').filter({ hasText: 'matching item is already on the list' })).toBeVisible();
      await expect(add.getByLabel('Add another anyway')).toBeVisible();

      // Re-submitting the duplicate unchecked is still rejected by the server.
      await add.getByRole('button', { name: 'Add item' }).click();
      await expect(view.getByRole('status').filter({ hasText: 'matching item is already on the list' })).toBeVisible();

      // Changing the item to a different name must submit cleanly without checking the duplicate box.
      await add.getByLabel('Item', { exact: true }).fill(different);
      if (javaScriptEnabled) await expect(add.getByLabel('Add another anyway')).toHaveCount(0);
      await add.getByRole('button', { name: 'Add item' }).click();
      await expect(view.getByRole('article').filter({ hasText: different })).toBeVisible();
    } finally { await context.close(); }
  });
}
