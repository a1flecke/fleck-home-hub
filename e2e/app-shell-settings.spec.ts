// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { freshHousehold, signInAs } from './support/households';
import { pageModule } from './support/modules';
import { hydrated, settle } from './support/navigation';

test('parents can navigate across areas via the persistent AppShell and reach all Settings pages', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Navigation family',
    members: [
      { name: 'Nav Parent', role: 'parent' },
      { name: 'Nav Kid', role: 'kid' }
    ]
  });

  await signInAs(page, household.members['Nav Parent']);
  await page.goto('/dashboard');

  const nav = page.getByRole('navigation', { name: 'Primary navigation' });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('link', { name: 'My Day', exact: true })).toHaveAttribute('aria-current', 'page');

  await nav.getByRole('link', { name: 'Groceries', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Grocery list' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Groceries', exact: true })).toHaveAttribute('aria-current', 'page');

  await nav.getByRole('link', { name: 'Settings', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute('aria-current', 'page');

  // Verify previously orphaned settings routes are now directly reachable from /settings.
  await page.getByRole('link', { name: 'Household access', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Household access' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Settings', exact: true })).toHaveAttribute('aria-current', 'page');

  await page.getByRole('link', { name: '← Settings', exact: true }).click();
  await settle(page);
  await page.getByRole('link', { name: 'Child profiles', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Child profiles' })).toBeVisible();

  await nav.getByRole('link', { name: 'Settings', exact: true }).click();
  await settle(page);
  await page.getByRole('link', { name: 'Household displays', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Household displays' })).toBeVisible();

  // Full-screen family display hides the AppShell.
  await nav.getByRole('link', { name: 'Family display', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Family display' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toHaveCount(0);
});

test('kids see only kid-safe navigation and account settings without parent controls', async ({ page }) => {
  const household = await freshHousehold({
    name: 'Kid nav family',
    members: [
      { name: 'Kid Nav Parent', role: 'parent' },
      { name: 'Kid Nav Child', role: 'kid' }
    ]
  });

  await signInAs(page, household.members['Kid Nav Child']);
  await page.goto('/dashboard');

  const nav = page.getByRole('navigation', { name: 'Primary navigation' });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Expenses', exact: true })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Chore week', exact: true })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Family display', exact: true })).toHaveCount(0);

  await nav.getByRole('link', { name: 'Settings', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Signed-in devices', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Household access', exact: true })).toHaveCount(0);
  await expect(page.getByText('Payday schedule')).toHaveCount(0);
  await expect(page.getByText('Household time zone')).toHaveCount(0);
});

test('settings timezone and payday forms survive delayed hydration and recover from invalid input', async ({ page, browser }) => {
  const household = await freshHousehold({
    name: 'Settings hydration family',
    members: [{ name: 'Hydration Parent', role: 'parent' }]
  });

  await signInAs(page, household.members['Hydration Parent']);
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  let release!: () => void;
  let blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });

  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('settings'), async route => { blocked(); await gate; await route.continue(); });
    await delayed.goto('/settings', { waitUntil: 'commit' });
    await requested;

    await delayed.getByText('Household time zone', { exact: true }).click();
    const timezoneForm = delayed.locator('form[action="?/timezone"]');
    await timezoneForm.getByLabel('Time zone (for example, America/Chicago)').fill('Asia/Tokyo');

    await delayed.getByText('Payday schedule', { exact: true }).click();
    const paydayForm = delayed.locator('form[action="?/payday"]');
    await paydayForm.getByLabel('First payday').fill('2099-01-01');
    await paydayForm.getByLabel('Frequency').selectOption('14');

    release();
    await hydrated(delayed);

    await expect(timezoneForm.getByLabel('Time zone (for example, America/Chicago)')).toHaveValue('Asia/Tokyo');
    await expect(paydayForm.getByLabel('First payday')).toHaveValue('2099-01-01');
    await expect(paydayForm.getByLabel('Frequency')).toHaveValue('14');
    expect(await timezoneForm.evaluate(form => Object.fromEntries(new FormData(form as HTMLFormElement)))).toMatchObject({ timezone: 'Asia/Tokyo' });
    expect(await paydayForm.evaluate(form => Object.fromEntries(new FormData(form as HTMLFormElement)))).toMatchObject({ anchor: '2099-01-01', cadence: '14' });

    // Submit an invalid time zone and confirm recovery keeps the disclosure open and preserves input.
    await timezoneForm.getByLabel('Time zone (for example, America/Chicago)').fill('Mars/Olympus');
    await timezoneForm.getByRole('button', { name: 'Save time zone' }).click();
    await expect(delayed.getByRole('alert')).toContainText('Enter a valid household time zone.');
    await expect(timezoneForm.getByLabel('Time zone (for example, America/Chicago)')).toHaveValue('Mars/Olympus');

    // Correct it and save.
    await timezoneForm.getByLabel('Time zone (for example, America/Chicago)').fill('America/New_York');
    await timezoneForm.getByRole('button', { name: 'Save time zone' }).click();
    await expect(delayed.getByRole('status')).toContainText('Household time zone saved.');
  } finally {
    release();
    await context.close();
  }
});
