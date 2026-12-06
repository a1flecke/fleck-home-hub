// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { settle } from './support/navigation';
import { freshHousehold } from './support/households';

const familyHousehold = () =>
  freshHousehold({
    name: 'Auth Flow Family',
    members: [
      { name: 'Jordan Parent', role: 'parent' }
    ]
  });

test('sign-in works without JavaScript and retains email on invalid password', async ({ browser }) => {
  const household = await familyHousehold();
  const parent = household.members['Jordan Parent'];
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  try {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(parent.email);
    await page.getByLabel('Password').fill('wrong-password-123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await settle(page);

    await expect(page.getByRole('alert')).toContainText('Unable to sign in');
    await expect(page.getByLabel('Email')).toHaveValue(parent.email);

    await page.getByLabel('Password').fill(parent.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await settle(page);

    await expect(page.getByRole('heading', { name: 'Hello, Jordan Parent' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('parent changes password in Settings and signs in with the new password', async ({ page }) => {
  const household = await familyHousehold();
  const parent = household.members['Jordan Parent'];
  const newPassword = 'Updated-Password-2099!';

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(parent.email);
  await page.getByLabel('Password').fill(parent.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Hello, Jordan Parent' })).toBeVisible();

  await page.goto('/settings');
  const changePw = page.locator('details').filter({ has: page.getByText('Change password', { exact: true }) });
  await changePw.getByText('Change password', { exact: true }).click();
  await changePw.getByLabel('Current password').fill(parent.password);
  await changePw.getByLabel('New password (at least 8 characters)').fill(newPassword);
  await changePw.getByLabel('Confirm new password').fill(newPassword);
  await changePw.getByRole('button', { name: 'Update password' }).click();
  await settle(page);

  await expect(page.getByRole('status')).toContainText('Password updated.');

  // Sign out and verify old password fails while new password succeeds
  await page.getByRole('button', { name: 'Sign out' }).click();
  await settle(page);

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(parent.email);
  await page.getByLabel('Password').fill(parent.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await settle(page);
  await expect(page.getByRole('alert')).toContainText('Unable to sign in');

  await page.getByLabel('Password').fill(newPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Hello, Jordan Parent' })).toBeVisible();
});
