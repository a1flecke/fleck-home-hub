// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { settle } from './support/navigation';
import { freshHousehold, signInAs } from './support/households';

const familyHousehold = () =>
  freshHousehold({
    name: 'Pinboard Family',
    members: [
      { name: 'Robin Parent', role: 'parent' },
      { name: 'Quinn Kid', role: 'kid' }
    ]
  });

test('parent creates family and parents-only reference notes, filters by category, and kid sees only family notes', async ({ page, browser }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Robin Parent']);

  await page.goto('/dashboard');
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Pinboard' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Household Pinboard', exact: true })).toBeVisible();

  // Add a family-visible Wi-Fi note (pinned)
  const addDisclosure = page.locator('details').filter({ has: page.getByText('Add a reference note', { exact: true }) });
  await addDisclosure.getByText('Add a reference note', { exact: true }).click();
  await addDisclosure.getByLabel('Title').fill('Guest Wi-Fi');
  await addDisclosure.getByLabel('Category').selectOption('wifi');
  await addDisclosure.getByLabel('Who can see this?').selectOption('family');
  await addDisclosure.getByLabel('Details').fill('SSID: FleckGuest\nPass: sunflower-99');
  await addDisclosure.getByLabel('Pin to top').check();
  await addDisclosure.getByRole('button', { name: 'Save note' }).click();
  await settle(page);
  await expect(page.getByRole('status')).toContainText('Reference note pinned.');

  // Add a parents-only home note
  await addDisclosure.getByText('Add a reference note', { exact: true }).click();
  await addDisclosure.getByLabel('Title').fill('Garage Keypad Code');
  await addDisclosure.getByLabel('Category').selectOption('home');
  await addDisclosure.getByLabel('Who can see this?').selectOption('parents');
  await addDisclosure.getByLabel('Details').fill('Master code: 8421');
  await addDisclosure.getByRole('button', { name: 'Save note' }).click();
  await settle(page);

  await expect(page.getByRole('heading', { name: 'Guest Wi-Fi', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Garage Keypad Code', exact: true })).toBeVisible();

  // Filter by Wi-Fi & Tech
  await page.getByRole('navigation', { name: 'Filter notes by category' }).getByRole('link', { name: 'Wi-Fi & Tech' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Guest Wi-Fi', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Garage Keypad Code', exact: true })).toHaveCount(0);

  // Kid visits /pinboard and sees Guest Wi-Fi but NEVER Garage Keypad Code or edit controls
  const kidContext = await browser.newContext();
  const kidPage = await kidContext.newPage();
  try {
    await signInAs(kidPage, household.members['Quinn Kid']);
    await kidPage.goto('/pinboard');
    await expect(kidPage.getByRole('heading', { name: 'Guest Wi-Fi', exact: true })).toBeVisible();
    await expect(kidPage.locator('main')).toContainText('sunflower-99');
    await expect(kidPage.locator('main')).not.toContainText('Garage Keypad Code');
    await expect(kidPage.locator('main')).not.toContainText('8421');
    await expect(kidPage.getByText('Add a reference note', { exact: true })).toHaveCount(0);
  } finally {
    await kidContext.close();
  }
});
