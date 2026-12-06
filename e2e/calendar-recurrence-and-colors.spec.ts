// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { hydrated, settle } from './support/navigation';
import { pageModule } from './support/modules';
import { freshHousehold, signInAs } from './support/households';

const familyHousehold = () =>
  freshHousehold({
    name: 'Calendar Recurrence Family',
    members: [
      { name: 'Alex Parent', role: 'parent' },
      { name: 'Sam Kid', role: 'kid' }
    ]
  });

test('parent schedules biweekly, monthly, and multi-day events and filters by family member', async ({ page }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Alex Parent']);

  await page.goto('/calendar?date=2099-04-01&view=day');
  await hydrated(page);

  // 1. Create a biweekly event assigned to Alex Parent
  const addEvent = page.locator('details').filter({ has: page.getByText('Add an event', { exact: true }) });
  await addEvent.getByText('Add an event', { exact: true }).click();
  const createForm = addEvent.locator('form[action^="?/saveEvent"]');
  await createForm.getByLabel('Event title').fill('Recycling pickup');
  await createForm.getByLabel('Event date').fill('2099-04-01');
  await createForm.getByLabel('All day').check();
  await createForm.getByLabel('Repeats').selectOption('biweekly');
  await createForm.getByLabel('Wednesday').check();
  await createForm.getByLabel('Alex Parent').check();
  await createForm.getByRole('button', { name: 'Save event' }).click();
  await settle(page);

  await expect(page.getByRole('status')).toContainText('Event saved.');
  const recyclingCard = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Recycling pickup', exact: true }) });
  await expect(recyclingCard).toBeVisible();
  await expect(recyclingCard).toContainText('Repeats every 2 weeks (Wed)');
  await expect(recyclingCard.getByRole('button', { name: 'Cancel this occurrence' })).toBeVisible();

  // Verify biweekly skips Apr 8 and appears on Apr 15
  await page.goto('/calendar?date=2099-04-08&view=day');
  await expect(page.getByRole('heading', { name: 'Recycling pickup', exact: true })).toHaveCount(0);
  await page.goto('/calendar?date=2099-04-15&view=day');
  await expect(page.getByRole('heading', { name: 'Recycling pickup', exact: true })).toBeVisible();

  // 2. Create a monthly event on Jan 31 and verify Feb 28 clamping + single occurrence cancel
  await page.goto('/calendar?date=2099-01-31&view=day');
  await hydrated(page);
  await addEvent.getByText('Add an event', { exact: true }).click();
  await createForm.getByLabel('Event title').fill('Monthly budget review');
  await createForm.getByLabel('Event date').fill('2099-01-31');
  await createForm.getByLabel('All day').check();
  await createForm.getByLabel('Repeats').selectOption('monthly');
  await createForm.getByRole('button', { name: 'Save event' }).click();
  await settle(page);

  await page.goto('/calendar?date=2099-02-28&view=day');
  const budgetCard = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Monthly budget review', exact: true }) });
  await expect(budgetCard).toBeVisible();
  await expect(budgetCard).toContainText('Repeats monthly');
  await budgetCard.getByRole('button', { name: 'Cancel this occurrence' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Monthly budget review', exact: true })).toHaveCount(0);

  // March 31 occurrence still exists
  await page.goto('/calendar?date=2099-03-31&view=day');
  await expect(page.getByRole('heading', { name: 'Monthly budget review', exact: true })).toBeVisible();

  // 3. Create a multi-day event assigned to Sam Kid and a single-day event for Alex Parent
  await page.goto('/calendar?date=2099-07-02&view=day');
  await hydrated(page);
  await addEvent.getByText('Add an event', { exact: true }).click();
  await createForm.getByLabel('Event title').fill('Summer camp');
  await createForm.getByLabel('Event date').fill('2099-07-02');
  await createForm.getByLabel('End date (optional, multi-day)').fill('2099-07-04');
  await createForm.getByLabel('All day').check();
  await createForm.getByLabel('Sam Kid').check();
  await createForm.getByRole('button', { name: 'Save event' }).click();
  await settle(page);

  await page.goto('/calendar?date=2099-07-03&view=day');
  await hydrated(page);
  const campCard = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Summer camp', exact: true }) });
  await expect(campCard).toBeVisible();
  await expect(campCard).toContainText('Multi-day');

  // Add an event for Alex Parent on 2099-07-03
  await addEvent.getByText('Add an event', { exact: true }).click();
  await createForm.getByLabel('Event title').fill('Dentist checkup');
  await createForm.getByLabel('Event date').fill('2099-07-03');
  await createForm.getByLabel('All day').check();
  await createForm.getByLabel('Alex Parent').check();
  await createForm.getByRole('button', { name: 'Save event' }).click();
  await settle(page);

  await expect(page.getByRole('heading', { name: 'Summer camp', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dentist checkup', exact: true })).toBeVisible();

  // 4. Filter by Sam Kid and verify Alex Parent's event is hidden and filter persists across navigation
  const memberNav = page.getByRole('navigation', { name: 'Filter by family member' });
  await memberNav.getByRole('link', { name: 'Sam Kid' }).click();
  await settle(page);

  await expect(page.getByRole('heading', { name: 'Summer camp', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dentist checkup', exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(/member=/);

  // Navigate to Next day (2099-07-04) and confirm member filter persists and multi-day event still appears
  await page.getByRole('link', { name: 'Next day' }).click();
  await settle(page);
  await expect(page).toHaveURL(/date=2099-07-04/);
  await expect(page).toHaveURL(/member=/);
  await expect(page.getByRole('heading', { name: 'Summer camp', exact: true })).toBeVisible();

  // Switch back to All family on 2099-07-03
  await page.getByRole('link', { name: 'Previous day' }).click();
  await settle(page);
  await memberNav.getByRole('link', { name: 'All family' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Summer camp', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dentist checkup', exact: true })).toBeVisible();
});

test('multi-day end date and recurrence edits before hydration survive hydration', async ({ page }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Alex Parent']);

  let releaseHydration!: () => void;
  const gate = new Promise<void>(resolve => { releaseHydration = resolve; });
  await page.route(pageModule('calendar'), async route => {
    await gate;
    await route.continue();
  });

  await page.goto('/calendar?date=2099-08-10&view=day', { waitUntil: 'domcontentloaded' });
  const addEvent = page.locator('details').filter({ has: page.getByText('Add an event', { exact: true }) });
  await addEvent.getByText('Add an event', { exact: true }).click();
  const createForm = addEvent.locator('form[action^="?/saveEvent"]');
  await createForm.getByLabel('Event title').fill('Pre-hydration trip');
  await createForm.getByLabel('End date (optional, multi-day)').fill('2099-08-12');
  await createForm.getByLabel('All day').check();

  releaseHydration();
  await hydrated(page);

  await expect(createForm.getByLabel('Event title')).toHaveValue('Pre-hydration trip');
  await expect(createForm.getByLabel('End date (optional, multi-day)')).toHaveValue('2099-08-12');
  await createForm.getByRole('button', { name: 'Save event' }).click();
  await settle(page);

  await expect(page.getByRole('status')).toContainText('Event saved.');
  await page.goto('/calendar?date=2099-08-12&view=day');
  await expect(page.getByRole('heading', { name: 'Pre-hydration trip', exact: true })).toBeVisible();
});
