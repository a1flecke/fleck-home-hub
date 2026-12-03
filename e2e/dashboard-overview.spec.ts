// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { freshHousehold, signInAs } from './support/households';
import { settle } from './support/navigation';

test('parent dashboard shows bills due soon and links to expenses while kids never see expenses', async ({ page, browser }) => {
  const household = await freshHousehold({
    name: 'Dashboard overview family',
    members: [
      { name: 'Overview Parent', role: 'parent' },
      { name: 'Overview Kid', role: 'kid' }
    ]
  });

  await signInAs(page, household.members['Overview Parent']);
  await page.goto('/expenses');
  await page.getByText('Add expense', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Add expense', exact: true });
  await form.getByLabel('Title', { exact: true }).fill('Water utility');
  await form.getByLabel('Planned amount ($)', { exact: true }).fill('45.50');
  await form.getByRole('button', { name: 'Save expense', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Expense added.');

  await page.goto('/dashboard');
  const bills = page.getByRole('region', { name: 'Bills due soon', exact: true });
  await expect(bills).toBeVisible();
  await expect(bills).toContainText('Water utility');
  await expect(bills).toContainText('$45.50');

  await bills.getByRole('link', { name: 'View all expenses', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Expenses', exact: true })).toBeVisible();

  const kidContext = await browser.newContext();
  try {
    const kidPage = await kidContext.newPage();
    await signInAs(kidPage, household.members['Overview Kid']);
    await kidPage.goto('/dashboard');
    await expect(kidPage.getByRole('region', { name: 'Bills due soon', exact: true })).toHaveCount(0);
    await expect(kidPage.getByText('Water utility')).toHaveCount(0);
  } finally {
    await kidContext.close();
  }
});

test('kid dashboard places To do today above Family dinners on a phone', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Kid priority family',
    members: [
      { name: 'Priority Parent', role: 'parent' },
      { name: 'Priority Kid', role: 'kid' }
    ]
  });

  await page.setViewportSize({ width: 375, height: 812 });
  await signInAs(page, household.members['Priority Kid']);
  await page.goto('/dashboard');

  const todo = page.getByRole('region', { name: 'To do today', exact: true });
  const dinners = page.getByRole('region', { name: 'Family dinners', exact: true });
  await expect(todo).toBeVisible();
  await expect(dinners).toBeVisible();

  const todoBox = await todo.boundingBox();
  const dinnersBox = await dinners.boundingBox();
  expect(todoBox).not.toBeNull();
  expect(dinnersBox).not.toBeNull();
  expect(todoBox!.y).toBeLessThan(dinnersBox!.y);
});
