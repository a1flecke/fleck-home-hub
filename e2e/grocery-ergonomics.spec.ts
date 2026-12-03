// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { freshHousehold, signInAs } from './support/households';
import { pageModule } from './support/modules';
import { hydrated } from './support/navigation';

test('categorized groceries group in store-walk order and toggle without full page reload', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Aisle family',
    members: [{ name: 'Shopper Parent', role: 'parent' }]
  });

  await signInAs(page, household.members['Shopper Parent']);
  await page.goto('/groceries');
  await hydrated(page);

  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Milk');
  await add.getByLabel('Quantity', { exact: true }).fill('1');
  await add.getByLabel('Unit', { exact: true }).fill('gal');
  await add.getByRole('combobox', { name: 'Aisle / category', exact: true }).selectOption('Dairy & Eggs');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Milk' })).toBeVisible();

  await add.getByLabel('Item', { exact: true }).fill('Spinach');
  await add.getByRole('combobox', { name: 'Aisle / category', exact: true }).selectOption('Produce');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Spinach' })).toBeVisible();

  await add.getByLabel('Item', { exact: true }).fill('Napkins');
  await add.getByRole('button', { name: 'Add item' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Napkins' })).toBeVisible();

  const toBuy = page.getByRole('region', { name: 'To buy' });
  const headings = await toBuy.locator('h3.uppercase').allTextContents();
  expect(headings.map(text => text.replace(/\s*\(\d+\)\s*$/, '').trim())).toEqual(['Produce', 'Dairy & Eggs', 'Other']);

  // Verify progressive enhancement: marking bought updates in place without reloading the document.
  await page.evaluate(() => { (window as unknown as Record<string, boolean>).__groceryNoReload = true; });
  await toBuy.getByRole('article').filter({ hasText: 'Milk' }).getByRole('button', { name: 'Mark bought' }).click();
  await expect(toBuy.getByRole('article').filter({ hasText: 'Milk' })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as Record<string, boolean>).__groceryNoReload)).toBe(true);

  // Open Bought and toggle Milk back to "To buy" — its Dairy & Eggs category must survive.
  const bought = page.locator('details[data-grocery-group="bought"]');
  await bought.locator(':scope > summary').click();
  await bought.getByRole('article').filter({ hasText: 'Milk' }).getByRole('button', { name: 'Mark to buy' }).click();
  await expect(toBuy.getByRole('article').filter({ hasText: 'Milk' })).toBeVisible();
  await expect(toBuy.getByRole('heading', { name: /Dairy & Eggs/ })).toBeVisible();
});

test('pre-hydration category selection survives hydration and submits in FormData', async ({ page, browser }) => {
  const household = await freshHousehold({
    name: 'Grocery hydration family',
    members: [{ name: 'Hydration Shopper', role: 'parent' }]
  });

  await signInAs(page, household.members['Hydration Shopper']);
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  let release!: () => void;
  let blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });

  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('groceries'), async route => { blocked(); await gate; await route.continue(); });
    await delayed.goto('/groceries', { waitUntil: 'commit' });
    await requested;

    const add = delayed.getByRole('form', { name: 'Add grocery item' });
    await add.getByLabel('Item', { exact: true }).fill('Pre-hydration Berries');
    await add.getByRole('combobox', { name: 'Aisle / category', exact: true }).selectOption('Produce');

    release();
    await hydrated(delayed);

    await expect(add.getByLabel('Item', { exact: true })).toHaveValue('Pre-hydration Berries');
    await expect(add.getByRole('combobox', { name: 'Aisle / category', exact: true })).toHaveValue('Produce');
    expect(await add.evaluate(form => Object.fromEntries(new FormData(form as HTMLFormElement)))).toMatchObject({
      name: 'Pre-hydration Berries',
      category: 'Produce'
    });
  } finally {
    release();
    await context.close();
  }
});
