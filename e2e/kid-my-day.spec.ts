// e2e-isolation: fresh-households
import { expect, test, type Page } from '@playwright/test';
import { freshHousehold, type SeededHousehold, type SeededMember } from './support/households';

// My Day buckets chores by the household's calendar day.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const offset = (days: number) => new Date(Date.parse(today + 'T00:00:00Z') + days * 86_400_000).toISOString().slice(0, 10);

/** Day Kid has work in every My Day section; Day Sibling owns a chore and a payment Day Kid must not see. */
function dayHousehold(): Promise<SeededHousehold> {
  const kid = 'Day Kid';
  return freshHousehold({
    name: 'Day household',
    members: [{ name: 'Day Parent', role: 'parent' }, { name: kid, role: 'kid' }, { name: 'Day Sibling', role: 'kid' }, { name: 'Day Empty Kid', role: 'kid' }],
    chores: [
      ...[1, 2, 3].map(index => ({ key: `today-${index}`, assignee: kid, title: `Day today ${index}`, dueDate: today, rewardCents: 200 })),
      ...[1, 2].map(index => ({ key: `overdue-${index}`, assignee: kid, title: `Day overdue ${index}`, dueDate: offset(-index - 1), rewardCents: 100 })),
      { key: 'rework', assignee: kid, title: 'Day rework one', dueDate: offset(-1), rewardCents: 200, status: 'needs_rework' as const, reworkReason: 'Please put the books back neatly' },
      ...[1, 2].map(index => ({ key: `pending-${index}`, assignee: kid, title: `Day pending ${index}`, dueDate: offset(-1), rewardCents: 150, status: 'pending_verification' as const })),
      { key: 'upcoming', assignee: kid, title: 'Day upcoming one', dueDate: offset(2), rewardCents: 200 },
      { key: 'later', assignee: kid, title: 'Day later one', dueDate: offset(60), rewardCents: 200 },
      ...[1, 2].map(index => ({ key: `verified-${index}`, assignee: kid, title: `Day verified ${index}`, dueDate: offset(-2), rewardCents: 250, status: 'verified' as const })),
      { key: 'sibling-secret', assignee: 'Day Sibling', title: 'Day sibling secret chore', dueDate: offset(-1), rewardCents: 999, status: 'verified' as const }
    ],
    payouts: [{ key: 'sibling', child: 'Day Sibling', actor: 'Day Parent', amountCents: 500, paidDate: offset(-1), note: 'Day sibling secret payment' }]
  });
}

async function signIn(page: Page, member: SeededMember, heading: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(member.email);
  await page.getByLabel('Password').fill(member.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
}

test('kid sees a friendly daily plan, large completion actions, and separated money', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const household = await dayHousehold();
  await signIn(page, household.members['Day Kid'], "Day Kid's My Day");
  await expect(page.getByText('Your day', { exact: true })).toBeVisible();
  for (const heading of ['To do today', 'Needs rework', 'Overdue', 'Awaiting approval', 'Coming up soon', 'Later', 'Recently completed', 'Coming up']) {
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
  }
  await expect(page.getByRole('region', { name: 'Needs rework' }).getByText('Please put the books back neatly')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Awaiting approval' }).getByText('Waiting for parent verification').first()).toBeVisible();
  await expect(page.getByRole('region', { name: 'Recently completed' }).getByText('Approved! You earned $2.50!').first()).toBeVisible();
  const earnings = page.getByRole('article', { name: 'Earnings for Day Kid' });
  await expect(earnings.getByText('Waiting for verification: $3.00')).toBeVisible();
  await expect(earnings.getByText('Verified earnings owed: $5.00')).toBeVisible();
  await expect(page.getByText('Pending money is not earned until a parent checks your work.')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Chore: Day today 1' })).toBeVisible();
  const button = page.getByRole('article', { name: 'Chore: Day today 1' }).getByRole('button', { name: 'Mark complete' });
  const box = await button.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(48);
  await expect(page.getByRole('article', { name: 'Chore: Day today 1' }).getByText('$2.00 reward')).toBeVisible();
  const siblingResponse = await page.request.get('/dashboard');
  const siblingHtml = await siblingResponse.text();
  expect(siblingHtml).not.toContain('Day sibling secret chore');
  expect(siblingHtml).not.toContain('Day sibling secret payment');
  await page.screenshot({ path: testInfo.outputPath('kid-my-day-mobile.png'), fullPage: true });

  await button.click();
  await expect(page.getByRole('status')).toContainText('Nice job! Waiting for a parent to check.');
  await expect(page.getByRole('region', { name: 'Awaiting approval' }).getByRole('article', { name: 'Chore: Day today 1' })).toBeVisible();
  await expect(earnings.getByText('Waiting for verification: $5.00')).toBeVisible();
  await expect(earnings.getByText('Verified earnings owed: $5.00')).toBeVisible();
  await expect(page.getByRole('region', { name: 'To do today' }).getByRole('article')).toHaveCount(2);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: testInfo.outputPath('kid-my-day-desktop.png'), fullPage: true });
});

test('kid completion works without JavaScript', async ({ page, browser }, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const household = await dayHousehold();
  await signIn(page, household.members['Day Kid'], "Day Kid's My Day");
  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 375, height: 812 } });
  try {
    const native = await context.newPage();
    await native.goto('/dashboard');
    const card = native.getByRole('article', { name: 'Chore: Day today 2' });
    await card.getByRole('button', { name: 'Mark complete' }).click();
    await expect(native.getByRole('status')).toContainText('Nice job! Waiting for a parent to check.');
    await expect(native.getByRole('region', { name: 'Awaiting approval' }).getByRole('article', { name: 'Chore: Day today 2' })).toBeVisible();
    await expect(native.getByRole('article', { name: 'Earnings for Day Kid' }).getByText('Waiting for verification:')).toBeVisible();
    await native.screenshot({ path: testInfo.outputPath('kid-my-day-native.png'), fullPage: true });
  } finally { await context.close(); }
});

test('empty kid day is calm and clear', async ({ page }) => {
  const household = await dayHousehold();
  await signIn(page, household.members['Day Empty Kid'], "Day Empty Kid's My Day");
  await expect(page.getByRole('heading', { name: 'To do today', exact: true })).toBeVisible();
  await expect(page.getByText('No chores yet. Enjoy your day!')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Earnings for Day Empty Kid' }).getByText('Verified earnings owed: $0.00')).toBeVisible();
});
