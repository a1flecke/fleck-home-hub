// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { settle } from './support/navigation';
import { freshHousehold, signInAs } from './support/households';

const familyHousehold = () =>
  freshHousehold({
    name: 'Reminders Family',
    members: [
      { name: 'Casey Parent', role: 'parent' },
      { name: 'Drew Kid', role: 'kid' }
    ]
  });

function todayInChicago(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const part = (type: string) => parts.find(item => item.type === type)?.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

test('parent sees reminders badge for today event and upcoming bill, dismisses/restores, and updates preferences', async ({ page, browser }) => {
  const household = await familyHousehold();
  await signInAs(page, household.members['Casey Parent']);

  const today = todayInChicago();
  // Create a calendar event for today via form POST
  const eventRes = await page.request.post('/calendar?/saveEvent', {
    form: { title: 'Music recital', date: today, allDay: 'on' },
    headers: { origin: 'http://127.0.0.1:4173' }
  });
  expect(await eventRes.json()).toMatchObject({ type: 'redirect', status: 303 });

  // Create an expense due today
  const expRes = await page.request.post('/expenses?/save', {
    form: { title: 'Water utility', amount: '45.00', dueDate: today, cadence: 'once', payee: 'City Water', category: 'Utilities', notes: '' },
    headers: { origin: 'http://127.0.0.1:4173' }
  });
  expect(await expRes.json()).toMatchObject({ type: 'redirect', status: 303 });

  await page.goto('/dashboard');
  const badgeLink = page.locator('header').getByRole('link', { name: /Reminders \(2\)/ });
  await expect(badgeLink).toBeVisible();
  await badgeLink.click();
  await settle(page);

  await expect(page.getByRole('heading', { name: 'Reminders', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bill due soon: Water utility', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Today: Music recital', exact: true })).toBeVisible();

  // Dismiss the event reminder and confirm badge drops to 1
  const eventArticle = page.getByRole('article').filter({ hasText: 'Today: Music recital' });
  await eventArticle.getByRole('button', { name: 'Dismiss' }).click();
  await settle(page);
  await expect(page.getByRole('status')).toContainText('Reminder dismissed.');
  await expect(page.getByRole('heading', { name: 'Today: Music recital', exact: true })).toHaveCount(0);
  await expect(page.locator('header').getByRole('link', { name: /Reminders \(1\)/ })).toBeVisible();

  // Restore dismissed reminders
  await page.getByRole('button', { name: /Restore 1 dismissed reminder/ }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Today: Music recital', exact: true })).toBeVisible();

  // Toggle bill reminders off in preferences
  const prefs = page.locator('details').filter({ has: page.getByText('Reminder preferences', { exact: true }) });
  await prefs.getByText('Reminder preferences', { exact: true }).click();
  await prefs.getByLabel('Upcoming and overdue bills').uncheck();
  await prefs.getByRole('button', { name: 'Save preferences' }).click();
  await settle(page);
  await expect(page.getByRole('status')).toContainText('Reminder preferences saved.');
  await expect(page.getByRole('heading', { name: 'Bill due soon: Water utility', exact: true })).toHaveCount(0);

  // Kid only sees today's event — never parent bill reminders
  const kidContext = await browser.newContext();
  const kidPage = await kidContext.newPage();
  try {
    await signInAs(kidPage, household.members['Drew Kid']);
    await kidPage.goto('/notifications');
    await expect(kidPage.getByRole('heading', { name: 'Today: Music recital', exact: true })).toBeVisible();
    await expect(kidPage.locator('main')).not.toContainText('Water utility');
  } finally {
    await kidContext.close();
  }
});
