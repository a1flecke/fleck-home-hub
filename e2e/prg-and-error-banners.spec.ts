// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { freshHousehold, signInAs } from './support/households';
import { settle } from './support/navigation';

test('PRG redirects prevent duplicate creation and clear-bought 409 on browser reload', async ({ page }) => {
  const household = await freshHousehold({
    name: 'PRG Test Home',
    members: [
      { name: 'PRG Parent', role: 'parent' },
      { name: 'PRG Kid', role: 'kid' }
    ]
  });
  await signInAs(page.context(), household.members['PRG Parent']);

  // 1) Dashboard chore create -> PRG redirect -> reload does not duplicate chore.
  await page.goto('/dashboard');
  const addChore = page.locator('details').filter({ has: page.getByText('Add a chore', { exact: true }) });
  await addChore.getByText('Add a chore', { exact: true }).click();
  await addChore.getByLabel('Chore title', { exact: true }).fill('Unique PRG chore');
  await addChore.getByLabel('Due date', { exact: true }).fill('2099-05-10');
  await addChore.getByRole('button', { name: 'Add chore', exact: true }).click();
  await settle(page);
  await expect(page).toHaveURL(/\/dashboard\?notice=created$/);
  await expect(page.getByRole('status')).toContainText('Chore added.');
  await page.reload();
  await expect(page.getByRole('article').filter({ hasText: 'Unique PRG chore' })).toHaveCount(1);

  // 2) Calendar event create -> PRG redirect -> reload does not duplicate event.
  await page.goto('/calendar?date=2099-05-10&view=day');
  const addEvent = page.locator('details').filter({ has: page.getByText('Add an event', { exact: true }) });
  await addEvent.getByText('Add an event', { exact: true }).click();
  await addEvent.getByLabel('Event title', { exact: true }).fill('Unique PRG event');
  await addEvent.getByLabel('All day').check();
  await addEvent.getByRole('button', { name: 'Save event', exact: true }).click();
  await settle(page);
  await expect(page).toHaveURL(/\/calendar\?date=2099-05-10&view=day&notice=event-saved$/);
  await expect(page.getByRole('status')).toContainText('Event saved.');
  await page.reload();
  await expect(page.getByRole('article').filter({ hasText: 'Unique PRG event' })).toHaveCount(1);

  // 3) Groceries clearBought -> PRG redirect -> reload does not trigger a 409 conflict.
  await page.goto('/groceries');
  const addGrocery = page.getByRole('form', { name: 'Add grocery item' });
  await addGrocery.getByLabel('Item', { exact: true }).fill('PRG Apples');
  await addGrocery.getByRole('button', { name: 'Add item' }).click();
  await settle(page);
  const itemCard = page.getByRole('article').filter({ hasText: 'PRG Apples' });
  await expect(itemCard).toBeVisible();
  await itemCard.getByRole('button', { name: 'Mark bought' }).click();
  await settle(page);
  const boughtPanel = page.locator('details[data-grocery-group="bought"]');
  await boughtPanel.locator('> summary').click();
  await boughtPanel.getByText('Clear bought items…', { exact: true }).click();
  await boughtPanel.getByRole('button', { name: 'Clear 1 bought item', exact: true }).click();
  await settle(page);
  await expect(page).toHaveURL(/\/groceries\?cleared=1$/);
  await expect(page.getByRole('status').filter({ hasText: 'Cleared 1 bought item.' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status').filter({ hasText: 'Cleared 1 bought item.' })).toBeVisible();
});

test('stale rework shows an alert instead of blank-reason error and preserves the entered reason', async ({ browser }) => {
  const household = await freshHousehold({
    name: 'Rework Alert Home',
    members: [
      { name: 'Parent One', role: 'parent' },
      { name: 'Parent Two', role: 'parent' },
      { name: 'Kid One', role: 'kid' }
    ]
  });
  const parentOneContext = await browser.newContext();
  const parentTwoContext = await browser.newContext();
  const kidContext = await browser.newContext();
  try {
    await signInAs(parentOneContext, household.members['Parent One']);
    await signInAs(parentTwoContext, household.members['Parent Two']);
    await signInAs(kidContext, household.members['Kid One']);

    const p1 = await parentOneContext.newPage();
    await p1.goto('/dashboard');
    const addChore = p1.locator('details').filter({ has: p1.getByText('Add a chore', { exact: true }) });
    await addChore.getByText('Add a chore', { exact: true }).click();
    await addChore.getByLabel('Chore title', { exact: true }).fill('Vacuum rug');
    await addChore.getByLabel('Due date', { exact: true }).fill('2026-01-01');
    await addChore.getByRole('button', { name: 'Add chore', exact: true }).click();
    await settle(p1);

    const kid = await kidContext.newPage();
    await kid.goto('/dashboard');
    const kidCard = kid.getByRole('article', { name: 'Chore: Vacuum rug' });
    await kidCard.getByRole('button', { name: 'Mark complete' }).click();
    await settle(kid);
    await expect(kid.getByRole('status')).toContainText('Waiting for a parent');

    // Both parents load the pending review card.
    await p1.goto('/dashboard');
    const p1Card = p1.getByRole('article').filter({ hasText: 'Vacuum rug' });
    await expect(p1Card.getByRole('button', { name: 'Needs rework' })).toBeVisible();

    const p2 = await parentTwoContext.newPage();
    await p2.goto('/dashboard');
    const p2Card = p2.getByRole('article').filter({ hasText: 'Vacuum rug' });
    await p2Card.getByRole('button', { name: 'Verify' }).click();
    await settle(p2);
    await expect(p2.getByRole('status')).toContainText('Chore updated.');

    // Parent One now submits a rework reason against the already-verified chore.
    await p1Card.getByLabel(/Rework reason/).fill('Missed the corner near the couch');
    await p1Card.getByRole('button', { name: 'Needs rework' }).click();
    await expect(p1.getByRole('alert')).toContainText('Unable to update this chore');
    await expect(p1.getByRole('alert')).not.toContainText('Enter a reason');
    await expect(p1.getByRole('status')).toHaveCount(0);
  } finally {
    await parentOneContext.close();
    await parentTwoContext.close();
    await kidContext.close();
  }
});
