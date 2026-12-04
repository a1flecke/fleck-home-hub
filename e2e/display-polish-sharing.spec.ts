// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { freshHousehold, signInAs } from './support/households';

test('family display shows a live clock and human-readable date, and inline sharing publishes events and chores', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Display polish family',
    members: [
      { name: 'Display Parent', role: 'parent' },
      { name: 'Display Kid', role: 'kid' }
    ]
  });

  await signInAs(page, household.members['Display Parent']);

  // Read household today from the display data endpoint.
  const displayRes = await page.request.get('/display/data');
  expect(displayRes.status()).toBe(200);
  const { today } = (await displayRes.json()) as { today: string };

  // Create a shared calendar event inline from /calendar.
  await page.goto(`/calendar?date=${today}&view=day`);
  await page.getByText('Add an event', { exact: true }).click();
  const eventForm = page.locator('form[action*="?/saveEvent"]');
  await eventForm.getByLabel('Event title', { exact: true }).fill('Family movie night');
  await eventForm.getByLabel('All day', { exact: true }).check();
  await eventForm.getByLabel('Share on family display', { exact: true }).check();
  await eventForm.getByRole('button', { name: 'Save event', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Event saved.');

  // Create a shared chore inline from /dashboard.
  await page.goto('/dashboard');
  await page.getByText('Add a chore', { exact: true }).click();
  const choreForm = page.locator('form[action="?/create"]');
  await choreForm.getByLabel('Chore title', { exact: true }).fill('Clear kitchen table');
  await choreForm.getByLabel('Due date', { exact: true }).fill(today);
  await choreForm.getByLabel('Share on family display', { exact: true }).check();
  await choreForm.getByRole('button', { name: 'Add chore', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Chore added.');

  // Open /display: verify live clock, human-readable date, and both inline-shared items.
  await page.goto('/display');
  await expect(page.locator('[data-display-clock]')).toHaveText(/\d{1,2}:\d{2}\s[AP]M/);
  await expect(page.locator(`main header time[datetime="${today}"]`)).toBeVisible();
  await expect(page.getByRole('region', { name: "Today's events" })).toContainText('Family movie night');
  await expect(page.getByRole('region', { name: 'Shared chores' })).toContainText('Clear kitchen table');
});
