// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { freshHousehold, signInAs } from './support/households';

test('lists page shows existing lists above Create a list on mobile', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Lists layout family',
    members: [{ name: 'Lists Parent', role: 'parent' }]
  });

  await page.setViewportSize({ width: 375, height: 812 });
  await signInAs(page, household.members['Lists Parent']);
  await page.goto('/lists');

  const listsHeading = page.getByRole('heading', { name: 'Your lists', exact: true });
  const createHeading = page.getByRole('heading', { name: 'Create a list', exact: true });
  await expect(listsHeading).toBeVisible();
  await expect(createHeading).toBeVisible();

  const listsBox = await listsHeading.boundingBox();
  const createBox = await createHeading.boundingBox();
  expect(listsBox).not.toBeNull();
  expect(createBox).not.toBeNull();
  expect(listsBox!.y).toBeLessThan(createBox!.y);
});

test('verify page keeps one-tap Verify prominent and tucks rework reason behind a disclosure', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Verify layout family',
    members: [
      { name: 'Verify Layout Parent', role: 'parent' },
      { name: 'Verify Layout Kid', role: 'kid' }
    ],
    chores: [
      { key: 'c1', assignee: 'Verify Layout Kid', title: 'Sweep porch', dueDate: '2026-12-03', rewardCents: 150, status: 'pending_verification' }
    ]
  });

  await signInAs(page, household.members['Verify Layout Parent']);
  await page.goto('/verify');

  const card = page.getByRole('article', { name: 'Review Sweep porch' });
  await expect(card.getByRole('button', { name: 'Verify and record $1.50' })).toBeVisible();
  await expect(card.getByLabel(/Reason for returning work/)).toBeHidden();

  await card.getByText('Return for rework…', { exact: true }).click();
  await expect(card.getByLabel(/Reason for returning work/)).toBeVisible();
});
