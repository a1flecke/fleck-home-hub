// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { freshHousehold, signInAs } from './support/households';
import { hydrated } from './support/navigation';

test('household members can save pantry staples and tap them onto the grocery list', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Staples family',
    members: [{ name: 'Staples Parent', role: 'parent' }]
  });

  await signInAs(page, household.members['Staples Parent']);
  await page.goto('/groceries');
  await hydrated(page);

  await page.getByText('Pantry staples', { exact: false }).click();
  const stapleForm = page.getByRole('form', { name: 'Save a pantry staple' });
  await stapleForm.getByLabel('Item', { exact: true }).fill('Eggs');
  await stapleForm.getByLabel('Quantity', { exact: true }).fill('1');
  await stapleForm.getByLabel('Unit', { exact: true }).fill('dozen');
  await stapleForm.getByRole('combobox', { name: 'Aisle / category', exact: true }).selectOption('Dairy & Eggs');
  await stapleForm.getByRole('button', { name: 'Save staple', exact: true }).click();

  await expect(page.getByRole('button', { name: 'Add Eggs', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add Eggs', exact: true }).click();

  const toBuy = page.getByRole('region', { name: 'To buy' });
  await expect(toBuy.getByRole('article').filter({ hasText: 'Eggs' })).toBeVisible();
  await expect(toBuy.getByRole('heading', { name: /Dairy & Eggs/ })).toBeVisible();
  await expect(page.getByText('On list', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Remove staple Eggs', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Remove staple Eggs', exact: true })).toHaveCount(0);
});

test('offline grocery toggles and additions queue locally and sync when connectivity returns', async ({ page, context }) => {
  const household = await freshHousehold({
    name: 'Offline grocery family',
    members: [{ name: 'Offline Shopper', role: 'parent' }]
  });

  await signInAs(page, household.members['Offline Shopper']);
  await page.goto('/groceries');
  await hydrated(page);

  // Add an initial online item.
  const add = page.getByRole('form', { name: 'Add grocery item' });
  await add.getByLabel('Item', { exact: true }).fill('Bread');
  await add.getByRole('button', { name: 'Add item', exact: true }).click();
  const toBuy = page.getByRole('region', { name: 'To buy' });
  await expect(toBuy.getByRole('article').filter({ hasText: 'Bread' })).toBeVisible();

  // Go offline, check off Bread, and add Apples.
  await context.setOffline(true);
  await toBuy.getByRole('article').filter({ hasText: 'Bread' }).getByRole('button', { name: 'Mark bought' }).click();
  await expect(toBuy.getByRole('article').filter({ hasText: 'Bread' })).toHaveCount(0);

  await add.getByLabel('Item', { exact: true }).fill('Apples');
  await add.getByRole('button', { name: 'Add item', exact: true }).click();
  await expect(toBuy.getByRole('article').filter({ hasText: 'Apples' })).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Saved offline (2 pending).' })).toBeVisible();

  // Restore connectivity and confirm both queued changes sync and persist across reload.
  await context.setOffline(false);
  await expect(page.getByRole('status').filter({ hasText: 'Offline changes synced.' })).toBeVisible();

  await page.reload();
  await expect(toBuy.getByRole('article').filter({ hasText: 'Apples' })).toBeVisible();
  await expect(toBuy.getByRole('article').filter({ hasText: 'Bread' })).toHaveCount(0);
  const bought = page.locator('details[data-grocery-group="bought"]');
  await bought.locator(':scope > summary').click();
  await expect(bought.getByRole('article').filter({ hasText: 'Bread' })).toBeVisible();
});
