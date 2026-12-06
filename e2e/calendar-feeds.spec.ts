// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { hydrated, settle } from './support/navigation';
import { freshHousehold, signInAs } from './support/households';

const familyHousehold = () =>
  freshHousehold({
    name: 'Feed Family',
    members: [
      { name: 'Morgan Parent', role: 'parent' },
      { name: 'Riley Kid', role: 'kid' }
    ]
  });

test('parent creates, fetches, and revokes a read-only iCal feed and manages external feeds', async ({ page, browser }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Morgan Parent']);

  // Create a household event first
  await page.goto('/calendar?date=2099-05-10&view=day');
  await hydrated(page);
  const addEvent = page.locator('details').filter({ has: page.getByText('Add an event', { exact: true }) });
  await addEvent.getByText('Add an event', { exact: true }).click();
  const createForm = addEvent.locator('form[action^="?/saveEvent"]');
  await createForm.getByLabel('Event title').fill('Family bike ride');
  await createForm.getByLabel('Event date').fill('2099-05-10');
  await createForm.getByLabel('All day').check();
  await createForm.getByRole('button', { name: 'Save event' }).click();
  await settle(page);
  await expect(page.getByRole('status')).toContainText('Event saved.');

  // Navigate to Calendar feeds & sync
  await page.getByRole('link', { name: 'Feeds & sync' }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Calendar feeds & sync', exact: true })).toBeVisible();

  // Create a subscription link
  await page.getByLabel('Link label (e.g. Apple Calendar)').fill('Morgan iPhone');
  await page.getByRole('button', { name: 'Create subscription link' }).click();
  await settle(page);

  await expect(page.getByRole('status')).toContainText('Subscription link created');
  const feedUrl = await page.getByLabel('iCal subscription URL').inputValue();
  expect(feedUrl).toContain('/calendar/feed/');

  // Fetch the iCal feed from an unauthenticated context (like Apple/Google Calendar)
  const anonContext = await browser.newContext();
  try {
    const icsResponse = await anonContext.request.get(feedUrl);
    expect(icsResponse.status()).toBe(200);
    expect(icsResponse.headers()['content-type']).toContain('text/calendar');
    const body = await icsResponse.text();
    expect(body).toContain('BEGIN:VCALENDAR');
    expect(body).toContain('SUMMARY:Family bike ride');
    expect(body).not.toContain(household.members['Morgan Parent'].email);

    // Revoke the subscription link and confirm immediate 404
    const tokenItem = page.locator('li').filter({ hasText: 'Morgan iPhone' });
    await tokenItem.getByRole('button', { name: 'Revoke' }).click();
    await settle(page);
    await expect(page.getByRole('status')).toContainText('Subscription link revoked.');

    const revokedResponse = await anonContext.request.get(feedUrl);
    expect(revokedResponse.status()).toBe(404);
  } finally {
    await anonContext.close();
  }

  // External feed validation rejects private/loopback URLs and preserves entered values
  await page.getByLabel('Feed name').fill('Local test');
  await page.getByLabel('Public .ics URL').fill('http://127.0.0.1/private.ics');
  await page.getByRole('button', { name: 'Add external feed' }).click();
  await settle(page);
  await expect(page.getByRole('alert')).toContainText('public host');
  await expect(page.getByLabel('Feed name')).toHaveValue('Local test');

  // Adding a valid public external feed succeeds and can be removed
  await page.getByLabel('Feed name').fill('School calendar');
  await page.getByLabel('Public .ics URL').fill('https://calendar.example.org/school.ics');
  await page.getByRole('button', { name: 'Add external feed' }).click();
  await settle(page);
  await expect(page.getByRole('status')).toContainText('External calendar feed added');

  const feedItem = page.locator('li').filter({ hasText: 'School calendar' });
  await expect(feedItem).toBeVisible();
  await feedItem.getByRole('button', { name: 'Remove' }).click();
  await settle(page);
  await expect(page.getByRole('status')).toContainText('External calendar feed removed.');
});

test('child cannot access calendar feed management', async ({ page }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Riley Kid']);

  const response = await page.goto('/calendar/feeds');
  expect(response?.status()).toBe(403);
});
