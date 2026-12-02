import { expect, test, type Browser, type Page } from '@playwright/test';
import { freshHousehold, signInAs, type SeededMember } from './support/households';

// e2e-isolation: fresh-households
// Disabling a member is a one-time action, so every test disables people in households it built.

test.use({ trace: 'off', video: 'off', screenshot: 'off' });

const base = 'http://127.0.0.1:4173';
const actionHeaders = { origin: base, accept: 'application/json', 'x-sveltekit-action': 'true' };
const signedOut = { type: 'redirect', status: 303, location: '/sign-in' };
async function expectSignInRedirect(page: Page, path: string) {
  const response = await page.request.get(path, { maxRedirects: 0 });
  expect(response.status()).toBe(303);
  expect(response.headers().location).toBe('/sign-in');
}
async function signIn(page: Page, member: SeededMember, heading: RegExp | string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(member.email);
  await page.getByLabel('Password').fill(member.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
}
async function signedInContext(browser: Browser, member: SeededMember, heading: string) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await context.newPage();
  await signIn(page, member, heading);
  return { context, page };
}

/** Sample Parent and the member about to be disabled, with a child's chore awaiting review. */
function revocationHousehold(target: { name: string; role: 'parent' | 'kid' }) {
  const members = [{ name: 'Sample Parent', role: 'parent' as const }, target];
  if (target.role !== 'kid') members.push({ name: 'Revoke Kid', role: 'kid' });
  return freshHousehold({
    members,
    chores: [{ key: 'pending', assignee: 'Revoke Kid', title: 'Revocation pending chore', dueDate: '2026-11-01', rewardCents: 250, status: 'pending_verification' }]
  });
}

/**
 * Multi Parent and Retained Parent share "Revocation example"; Retained Parent also has
 * "Remaining household", and Multi Parent another household, so both see the household chooser.
 */
async function sharedHouseholds() {
  const selected = await freshHousehold({ name: 'Revocation example', members: [
    { name: 'Multi Parent', role: 'parent' }, { name: 'Retained Parent', role: 'parent' },
    { name: 'Retry Script', role: 'kid' }, { name: 'Retry Native', role: 'kid' }
  ] });
  const remaining = await freshHousehold({ name: 'Remaining household', members: [{ name: 'Retained Parent', role: 'parent', existing: selected.members['Retained Parent'] }] });
  await freshHousehold({ name: 'Multi Parent elsewhere', members: [{ name: 'Multi Parent', role: 'parent', existing: selected.members['Multi Parent'] }] });
  return { selected, remaining, settings: (id: string) => `/settings/household?household=${encodeURIComponent(id)}` };
}

test('disabling the final membership signs out the child in their existing browser', async ({ page, browser }, testInfo) => {
  const household = await revocationHousehold({ name: 'Revoke Kid', role: 'kid' });
  await page.setViewportSize({ width: 375, height: 812 });
  const kid = await signedInContext(browser, household.members['Revoke Kid'], "Revoke Kid's My Day");
  try {
    await signIn(page, household.members['Sample Parent'], 'Hello, Sample Parent');
    await page.goto('/settings/household');
    const person = page.getByRole('listitem').filter({ hasText: 'Revoke Kid' });
    await expect(person).toContainText('Child');
    await person.getByText('Disable access for Revoke Kid').click();
    await expect(person.getByText('immediately lose access', { exact: false })).toBeVisible();
    await person.getByRole('button', { name: 'Confirm disable Revoke Kid' }).click();
    await expect(page.getByRole('status')).toContainText('Access disabled');
    await expect(page.getByRole('heading', { name: 'Disabled access' })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'disabled' }).filter({ hasText: 'Revoke Kid' })).toContainText('by Sample Parent');
    await page.screenshot({ path: testInfo.outputPath('household-member-disabled-mobile.png') });
    for (const path of ['/dashboard', '/groceries', '/calendar', '/display/data']) {
      await expectSignInRedirect(kid.page, path);
    }
    const grocery = await kid.page.request.post('/groceries?/add', { form: { name: 'Forbidden item', quantity: '', unit: '' }, headers: actionHeaders });
    expect(await grocery.json()).toMatchObject(signedOut);
    const submit = await kid.page.request.post('/dashboard?/transition', { form: { id: household.chores.pending, action: 'submit' }, headers: actionHeaders });
    expect(await submit.json()).toMatchObject(signedOut);
    await kid.page.goto('/dashboard');
    await expect(kid.page).toHaveURL('/sign-in');
    const reSignIn = await kid.page.request.post('/api/auth/sign-in/email', {
      headers: { origin: base },
      data: { email: household.members['Revoke Kid'].email, password: household.members['Revoke Kid'].password }
    });
    expect(reSignIn.status()).toBe(401);
    await page.goto('/groceries');
    await expect(page.getByText('Forbidden item')).toHaveCount(0);
  } finally { await kid.context.close(); }
});

test('a disabled parent cannot invite, approve chores or open household settings', async ({ page, browser }) => {
  const household = await revocationHousehold({ name: 'Revoke Parent', role: 'parent' });
  const former = await signedInContext(browser, household.members['Revoke Parent'], 'Hello, Revoke Parent');
  try {
    await signIn(page, household.members['Sample Parent'], 'Hello, Sample Parent');
    await page.goto('/settings/household');
    const person = page.getByRole('listitem').filter({ hasText: 'Revoke Parent' });
    await person.getByText('Disable access for Revoke Parent').click();
    await person.getByRole('button', { name: 'Confirm disable Revoke Parent' }).click();
    await expect(page.getByRole('status')).toContainText('Access disabled');
    await expect(person.getByText('Disable access for')).toHaveCount(0);
    await expectSignInRedirect(former.page, '/settings/household');
    const invite = await former.page.request.post('/settings/household?/invite', { form: { role: 'kid' }, headers: actionHeaders });
    expect(await invite.json()).toMatchObject(signedOut);
    const verify = await former.page.request.post('/dashboard?/transition', { form: { id: household.chores.pending, action: 'verify' }, headers: actionHeaders });
    expect(await verify.json()).toMatchObject(signedOut);
    const disable = await former.page.request.post('/settings/household?/disable', { form: { member: 'anyone' }, headers: actionHeaders });
    expect(await disable.json()).toMatchObject(signedOut);
    await page.goto('/dashboard');
    await expect(page.getByText('Revocation pending chore')).toBeVisible();
  } finally { await former.context.close(); }
});

test('two parents disabling each other at once leave exactly one active parent', async ({ browser }) => {
  const race = await freshHousehold({ name: 'Race household', members: [{ name: 'Race One', role: 'parent' }, { name: 'Race Two', role: 'parent' }] });
  const raceSettings = `/settings/household?household=${encodeURIComponent(race.id)}`;
  const one = await signedInContext(browser, race.members['Race One'], 'Hello, Race One');
  const two = await signedInContext(browser, race.members['Race Two'], 'Hello, Race Two');
  try {
    const members = async (page: Page) => (await page.goto('/settings/household'))?.status();
    // Learn each member id from the settings form each parent legitimately sees.
    const idOf = async (page: Page, name: string) => {
      await members(page);
      return page.getByRole('listitem').filter({ hasText: name }).locator('input[name="member"]').inputValue({ timeout: 5000 }).catch(async () => {
        await page.getByRole('listitem').filter({ hasText: name }).getByText('Disable access for').click();
        return page.getByRole('listitem').filter({ hasText: name }).locator('input[name="member"]').inputValue();
      });
    };
    const twoId = await idOf(one.page, 'Race Two');
    const oneId = await idOf(two.page, 'Race One');
    const action = `/settings/household?/disable&household=${encodeURIComponent(race.id)}`;
    const [a, b] = await Promise.all([
      one.page.request.post(action, { form: { member: twoId }, headers: { origin: base } }),
      two.page.request.post(action, { form: { member: oneId }, headers: { origin: base } })
    ]);
    const outcomes = await Promise.all([a, b].map(async (r) => (r.status() === 403 ? 'denied' : JSON.stringify(await r.json()).includes('Access disabled') ? 'disabled' : 'rejected')));
    expect(outcomes.filter((o) => o === 'disabled')).toHaveLength(1);
    const access = [(await one.page.request.get(raceSettings, { maxRedirects: 0 })).status(), (await two.page.request.get(raceSettings, { maxRedirects: 0 })).status()];
    expect(access.sort()).toEqual([200, 303]);
  } finally { await one.context.close(); await two.context.close(); }
});

test('the same session keeps access to its other household after a parent is disabled', async ({ page, browser }) => {
  const { selected, remaining, settings } = await sharedHouseholds();
  const selectedHousehold = selected.id, selectedSettings = settings(selected.id), remainingSettings = settings(remaining.id);
  const retained = await signedInContext(browser, selected.members['Retained Parent'], 'Hello, Retained Parent');
  try {
    await retained.page.goto(selectedSettings);
    await expect(retained.page.getByText('Multi Parent · Parent', { exact: true })).toBeVisible();
    await signIn(page, selected.members['Multi Parent'], 'Hello, Multi Parent');
    await page.goto(selectedSettings);
    await expect(page.getByRole('combobox', { name: 'Household', exact: true })).toHaveValue(selectedHousehold);
    const member = page.getByRole('listitem').filter({ hasText: 'Retained Parent · Parent' });
    await member.getByText('Disable access for Retained Parent', { exact: true }).click();
    await member.getByRole('button', { name: 'Confirm disable Retained Parent', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Access disabled');
    await expect(member).toContainText('disabled');
    await expect(page.getByRole('combobox', { name: 'Household', exact: true })).toHaveValue(selectedHousehold);

    expect((await retained.page.request.get(selectedSettings, { maxRedirects: 0 })).status()).toBe(403);
    const write = await retained.page.request.post(`/settings/household?/invite&household=${encodeURIComponent(selectedHousehold)}`, {
      form: { role: 'kid' }, headers: actionHeaders, maxRedirects: 0
    });
    expect(write.status()).toBe(403);
    await retained.page.goto(remainingSettings);
    await expect(retained.page.getByText('Retained Parent · Parent (you)', { exact: true })).toBeVisible();
    await expect(retained.page.getByText('Multi Parent · Parent', { exact: true })).toHaveCount(0);
  } finally { await retained.context.close(); }
});

for (const javaScriptEnabled of [true, false]) {
  const target = javaScriptEnabled ? 'Retry Script' : 'Retry Native';
  test(`a rejected disable can be corrected with JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, async ({ browser }) => {
    const { selected, settings } = await sharedHouseholds();
    const selectedHousehold = selected.id, selectedSettings = settings(selected.id);
    const context = await browser.newContext({ javaScriptEnabled, viewport: { width: 375, height: 812 } });
    try {
      await signInAs(context, selected.members['Multi Parent']);
      const page = await context.newPage();
      await page.goto(selectedSettings);
      await expect(page.getByRole('heading', { name: 'Household access' })).toBeVisible();
      const member = page.getByRole('listitem').filter({ hasText: `${target} · Child` });
      const openConfirmation = () => member.getByText(`Disable access for ${target}`, { exact: true }).click();
      const confirm = member.getByRole('button', { name: `Confirm disable ${target}`, exact: true });
      const memberId = await member.locator('input[name="member"]').inputValue();
      const disableAction = `${base}/settings/household?/disable&household=${encodeURIComponent(selectedHousehold)}`;
      const status = page.getByRole('status');
      await page.route(url => url.href === disableAction, async route => {
        // Alter the submitted value after the browser serializes the form.
        const data = new URLSearchParams(route.request().postData() ?? '');
        expect(data.get('member')).toBe(memberId);
        data.set('member', 'missing-synthetic-member');
        await route.continue({ postData: data.toString() });
      }, { times: 1 });

      await openConfirmation();
      const [rejected] = await Promise.all([
        page.waitForResponse(response => response.url() === disableAction && response.request().method() === 'POST'),
        confirm.click()
      ]);
      expect(rejected.status()).toBe(400);
      await expect(page.getByRole('alert')).toHaveText('That person is not part of this household. Reload and try again.');
      await expect(page.getByRole('combobox', { name: 'Household', exact: true })).toHaveValue(selectedHousehold);
      await expect(member.getByText(`${target} · Child`, { exact: true })).toBeVisible();

      await openConfirmation();
      const [corrected] = await Promise.all([
        page.waitForResponse(response => response.url() === disableAction && response.request().method() === 'POST'),
        confirm.click()
      ]);
      expect(corrected.status()).toBe(200);
      expect(new URLSearchParams(corrected.request().postData() ?? '').get('member')).toBe(memberId);
      await expect(status).toHaveText('Access disabled. They can no longer use this household.');
      await expect(member).toContainText('disabled');
      await expect(page.getByRole('combobox', { name: 'Household', exact: true })).toHaveValue(selectedHousehold);
    } finally { await context.close(); }
  });
}
