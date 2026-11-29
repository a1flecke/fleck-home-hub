// e2e-isolation: fresh-households
import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test, openInvitation } from './invitation-test';
import { freshHousehold, signInAs, type SeededMember } from './support/households';
import { hydrated, settle } from './support/navigation';
import { pageModule } from './support/modules';

test.use({ trace: 'off', screenshot: 'off', video: 'off', viewport: { width: 375, height: 812 } });

/** Signs a bare request context in through the real sign-in API and checks the result. */
async function apiSignIn(request: APIRequestContext, member: SeededMember) {
  const origin = 'http://127.0.0.1:4173';
  const response = await request.post('/api/auth/sign-in/email', { headers: { origin }, data: { email: member.email, password: member.password } });
  expect(response.status(), `sign in ${member.name}`).toBe(200);
}

/** A parent and a child, so every test starts with no pending invitations. */
const homeHousehold = () => freshHousehold({ name: 'Example', members: [{ name: 'Sample Parent', role: 'parent' }, { name: 'Sample Kid', role: 'kid' }] });
/** An unrelated household with its own parent. */
const awayHousehold = () => freshHousehold({ name: 'Other household', members: [{ name: 'Other Parent', role: 'parent' }] });
/** Invited people create real accounts, so their emails are unique to each run of a test. */
const uniqueTag = () => randomUUID().slice(0, 8);
/** Invitees choose their own password; each run of a test uses a different one. */
const passwordFor = (tag: string) => `synthetic-invitee-${tag}-secret`;

function pendingInvitation(page: Page, role: 'Parent' | 'Child') {
  return page.getByRole('article').filter({ has: page.getByText(`${role} invitation pending`, { exact: true }) });
}

async function pendingInvitationIds(page: Page, role: 'Parent' | 'Child') {
  return pendingInvitation(page, role).locator('input[name="id"]').evaluateAll(inputs => inputs.map(input => (input as HTMLInputElement).value));
}

async function expectNewInvitation(page: Page, role: 'Parent' | 'Child', previous: string[]) {
  const existing = previous.map(id => `:not([value="${id}"])`).join('');
  const added = pendingInvitation(page, role).filter({ has: page.locator(`input[name="id"]${existing}`) });
  await expect(added).toHaveCount(1);
  await expect(added).toBeVisible();
}

test('a parent invites another parent and that parent can manage household access', async ({ page, browser }) => {
  const household = await homeHousehold();
  const tag = uniqueTag();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/settings/household');
  await expect(page.getByRole('heading', { name: 'Household access' })).toBeVisible();
  await page.getByLabel('Invite as').selectOption('parent');
  const gate = Promise.withResolvers<void>(), requested = Promise.withResolvers<void>();
  const householdModule = pageModule('settings/household');
  await page.route(householdModule, async route => {
    requested.resolve();
    await gate.promise;
    await route.continue();
  });
  let link!: string;
  try {
    const submission = page.waitForRequest((request) => request.method() === 'POST');
    await page.getByRole('button', { name: 'Create invitation' }).click({ noWaitAfter: true });
    expect((await submission).headers().origin).toBe('http://127.0.0.1:4173');
    const linkInput = page.getByLabel('Invitation link');
    await expect(linkInput).toBeVisible();
    await requested.promise;
    await expect(linkInput).toHaveAttribute('type', 'text');
    await expect(linkInput).toHaveAttribute('readonly', '');
    link = await linkInput.inputValue();
    await linkInput.selectText();
    expect(await linkInput.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd])).toEqual([0, link.length]);
    gate.resolve();
    await hydrated(page);
    // Hydration must not reset input.value and collapse an active selection before the user copies it.
    expect(await linkInput.evaluate((input: HTMLInputElement) => [input.selectionStart, input.selectionEnd])).toEqual([0, link.length]);
    await linkInput.evaluate((input: HTMLInputElement) => { input.value = ''; input.removeAttribute('value'); });
  } finally {
    gate.resolve();
    await page.unroute(householdModule);
  }
  expect(link.includes('/accept-invitation#')).toBe(true);
  await expect(page.getByText('Parent invitation pending')).toBeVisible();
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, recordVideo: undefined });
  try {
    const invitee = await context.newPage();
    await openInvitation(invitee, link);
    await invitee.getByLabel('Name').fill('Invited Parent');
    await invitee.getByLabel('Email').fill(`invited-parent-${tag}@example.test`);
    await invitee.getByLabel('Password').fill(passwordFor(tag));
    await invitee.getByRole('button', { name: 'Create account' }).click();
    await expect(invitee.getByText('Your account is ready.', { exact: false })).toBeVisible();
    await invitee.goto('/sign-in');
    await invitee.getByLabel('Email').fill(`invited-parent-${tag}@example.test`);
    await invitee.getByLabel('Password').fill(passwordFor(tag));
    await invitee.getByRole('button', { name: 'Sign in' }).click();
    await expect(invitee.getByRole('heading', { name: 'Hello, Invited Parent' })).toBeVisible();
    await invitee.goto('/settings/household');
    await expect(invitee.getByRole('listitem').filter({ hasText: 'Invited Parent · Parent (you)' })).toBeVisible();
    await expect(invitee.getByRole('listitem').filter({ hasText: 'Sample Parent · Parent' })).toBeVisible();
  } finally { await context.close(); }
});

test('a child joins after correcting an existing-email error and cannot administer access', async ({ page, browser }) => {
  const household = await homeHousehold();
  const tag = uniqueTag();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/settings/household');
  const previous = await pendingInvitationIds(page, 'Child');
  await page.getByLabel('Invite as').selectOption('kid');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  await expectNewInvitation(page, 'Child', previous);
  const link = await page.getByLabel('Invitation link').inputValue();
  await page.getByLabel('Invitation link').evaluate((input: HTMLInputElement) => { input.value = ''; input.removeAttribute('value'); });
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const gate = Promise.withResolvers<void>(), requested = Promise.withResolvers<void>();
  try {
    const child = await context.newPage();
    const formModule = pageModule('accept-invitation');
    let delayCorrection = false;
    await child.route(formModule, async route => {
      if (delayCorrection) {
        requested.resolve();
        await gate.promise;
      }
      await route.continue();
    });
    await openInvitation(child, link);
    const create = child.getByRole('button', { name: 'Create account' });
    await expect(create).toBeEnabled();
    await child.getByLabel('Name').fill('Invited Child');
    await child.getByLabel('Email').fill(household.members['Sample Parent'].email);
    await child.getByLabel('Password').fill(passwordFor(tag));
    delayCorrection = true;
    await create.click({ noWaitAfter: true });
    await expect(child.getByRole('alert')).toContainText('existing accounts cannot be linked');
    await requested.promise;
    await expect(child.getByLabel('Name')).toHaveValue('Invited Child');
    const email = child.getByLabel('Email');
    await expect(email).toHaveValue(household.members['Sample Parent'].email);
    await email.focus();
    await email.evaluate(input => (input as HTMLInputElement).select());
    gate.resolve();
    await expect(create).toBeEnabled();
    await child.unroute(formModule);
    await child.keyboard.insertText(`invited-child-${tag}@example.test`);
    await expect(email).toHaveValue(`invited-child-${tag}@example.test`);
    await child.getByLabel('Password').fill(passwordFor(tag));
    await child.getByRole('button', { name: 'Create account' }).click();
    await expect(child.getByText('Your account is ready.', { exact: false })).toBeVisible();
    await child.goto('/sign-in');
    await child.getByLabel('Email').fill(`invited-child-${tag}@example.test`);
    await child.getByLabel('Password').fill(passwordFor(tag));
    await child.getByRole('button', { name: 'Sign in' }).click();
    await expect(child.getByRole('heading', { name: "Invited Child's My Day" })).toBeVisible();
    const response = await child.goto('/settings/household');
    expect(response?.status()).toBe(403);
  } finally { gate.resolve(); await context.close(); }
});

test('child role selected before hydration is submitted as child', async ({ page, browser }) => {
  const household = await homeHousehold();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/settings/household');
  await page.getByLabel('Invite as').selectOption('kid');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  await expect(page.getByLabel('Invitation link')).toBeVisible();
  const previous = await pendingInvitationIds(page, 'Child');
  expect(previous.length).toBeGreaterThan(0);
  const context = await browser.newContext({ storageState: await page.context().storageState() });
  let release!: () => void, blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });
  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('settings/household'), async route => { blocked(); await gate; await route.continue(); });
    await delayed.goto('/settings/household', { waitUntil: 'commit' });
    await requested;
    await delayed.getByLabel('Invite as').selectOption('kid');
    release();
    await hydrated(delayed);
    await expect(delayed.getByLabel('Invite as')).toHaveValue('kid');
    const form = delayed.locator('form[action^="?/invite"]');
    expect(await form.evaluate((element: HTMLFormElement) => new FormData(element).get('role'))).toBe('kid');
    await form.getByRole('button', { name: 'Create invitation' }).click();
    await delayed.getByLabel('Invitation link').evaluate((element: HTMLInputElement) => { element.value = ''; element.removeAttribute('value'); });
    await expectNewInvitation(delayed, 'Child', previous);
  } finally { release(); await context.close(); }
});

test('household invitation actions reject anonymous, child, cross-household, and forged role requests', async ({ request }) => {
  const household = await homeHousehold();
  const away = await awayHousehold();
  const origin = 'http://127.0.0.1:4173';
  const headers = { origin, accept: 'application/json', 'x-sveltekit-action': 'true' };
  const anonymous = await request.post('/settings/household?/invite', { headers, form: { role: 'parent' }, maxRedirects: 0 });
  const anonymousBody = await anonymous.json();
  expect(anonymousBody).toMatchObject({ type: 'redirect', status: 303, location: '/sign-in' });
  await apiSignIn(request, household.members['Sample Kid']);
  expect((await request.get('/dashboard')).status()).toBe(200);
  const child = await request.post('/settings/household?/invite', { headers, form: { role: 'parent' } });
  expect(child.status()).toBe(403);
  expect((await child.json()).type).toBe('error');
  await request.post('/api/auth/sign-out', { headers: { origin }, data: {} });
  await apiSignIn(request, household.members['Sample Parent']);
  expect((await request.get('/dashboard')).status()).toBe(200);
  const other = await request.post(`/settings/household?/invite&household=${away.id}`, { headers, form: { role: 'kid' } });
  expect(other.status()).toBe(403);
  expect((await other.json()).type).toBe('error');
  const forged = await request.post('/settings/household?/invite', { headers, form: { role: 'administrator' } });
  expect(forged.status()).toBe(400);
  expect(await forged.json()).toMatchObject({ type: 'failure', status: 400 });
});

test('account details entered before hydration survive and are submitted', async ({ page, browser }) => {
  const household = await homeHousehold();
  const tag = uniqueTag();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/settings/household');
  await page.getByLabel('Invite as').selectOption('kid');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  const link = await page.getByLabel('Invitation link').inputValue();
  await page.getByLabel('Invitation link').evaluate((input: HTMLInputElement) => { input.value = ''; input.removeAttribute('value'); });
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  let release!: () => void, blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });
  try {
    const delayed = await context.newPage();
    await delayed.route(pageModule('accept-invitation'), async route => { blocked(); await gate; await route.continue(); });
    await openInvitation(delayed, link, { waitUntil: 'commit' });
    await requested;
    await delayed.getByLabel('Name').fill('Early Child');
    await delayed.getByLabel('Email').fill(`early-child-${tag}@example.test`);
    await delayed.getByLabel('Password').fill(passwordFor(tag));
    await expect(delayed.getByRole('button', { name: 'Create account' })).toBeDisabled();
    release();
    await hydrated(delayed);
    await expect(delayed.getByLabel('Name')).toHaveValue('Early Child');
    await expect(delayed.getByLabel('Email')).toHaveValue(`early-child-${tag}@example.test`);
    await expect(delayed.getByLabel('Password')).toHaveValue(passwordFor(tag));
    const form = delayed.locator('form');
    expect(await form.evaluate((element: HTMLFormElement) => { const data = new FormData(element); return [data.get('name'), data.get('email'), data.get('password')]; })).toEqual(['Early Child', `early-child-${tag}@example.test`, passwordFor(tag)]);
    await delayed.getByRole('button', { name: 'Create account' }).click();
    await expect(delayed.getByText('Your account is ready.', { exact: false })).toBeVisible();
  } finally { release(); await context.close(); }
});


test('household selection made before hydration survives and opens the chosen household', async ({ page }) => {
  const first = await freshHousehold({ name: 'Example', members: [{ name: 'Sample Parent', role: 'parent' }, { name: 'Multi Parent', role: 'parent' }] });
  const multi = first.members['Multi Parent'];
  const second = await freshHousehold({ name: 'Other household', members: [{ name: 'Other Parent', role: 'parent' }, { name: 'Multi Parent', role: 'parent', existing: multi }] });
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(multi.email);
  await page.getByLabel('Password').fill(multi.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Multi Parent' })).toBeVisible();
  let release!: () => void, blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });
  try {
    await page.route(pageModule('settings/household'), async route => { blocked(); await gate; await route.continue(); });
    await page.goto('/settings/household', { waitUntil: 'commit' });
    await requested;
    const selector = page.locator('select[name=household]');
    await selector.selectOption(second.id);
    release();
    await hydrated(page);
    await expect(selector).toHaveValue(second.id);
    const form = selector.locator('xpath=ancestor::form');
    expect(await form.evaluate((element: HTMLFormElement) => new FormData(element).get('household'))).toBe(second.id);
    await form.getByRole('button', { name: 'Show household' }).click();
    await settle(form);
    await expect(page.getByText('Other Parent · Parent')).toBeVisible();
    await expect(page.getByText('Sample Parent · Parent')).toHaveCount(0);
  } finally { release(); }
});


for (const javaScriptEnabled of [true, false]) {
  test(`failed child invitation preserves role for correction (JavaScript ${javaScriptEnabled ? 'on' : 'off'})`, async ({ browser }) => {
    const home = await freshHousehold({ name: 'Example', members: [{ name: 'Multi Parent', role: 'parent' }] });
    const multi = home.members['Multi Parent'];
    const failing = await freshHousehold({ name: 'Validation example', failChildInvitations: true, members: [{ name: 'Validation Parent', role: 'parent' }, { name: 'Multi Parent', role: 'parent', existing: multi }] });
    const context = await browser.newContext({ javaScriptEnabled });
    const page = await context.newPage();
    try {
      // The sign-in control requires JavaScript, so authenticate through the real API.
      await signInAs(context, multi);
      await page.goto(`/settings/household?household=${failing.id}`);
      await expect(page.getByRole('heading', { name: 'Household access' })).toBeVisible();
      await page.getByLabel('Invite as').selectOption('kid');
      await page.getByRole('button', { name: 'Create invitation' }).click();
      await expect(page.getByRole('status')).toContainText('could not be created');
      await expect(page.getByLabel('Invite as')).toHaveValue('kid');
      await expect(page.locator('select[name=household]')).toHaveValue(failing.id);
      await page.getByLabel('Invite as').selectOption('parent');
      await page.getByRole('button', { name: 'Create invitation' }).click();
      await expect(page.getByLabel('Invitation link')).toBeVisible();
      await page.getByLabel('Invitation link').evaluate((input: HTMLInputElement) => { input.value = ''; input.removeAttribute('value'); });
      await expect(page.getByText('Parent invitation pending').last()).toBeVisible();
    } finally { await context.close(); }
  });
}


test('a parent revokes a copied invitation and redemption fails', async ({ page, browser }) => {
  const household = await homeHousehold();
  const tag = uniqueTag();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  await page.goto('/settings/household');
  await page.getByLabel('Invite as').selectOption('kid');
  await page.getByRole('button', { name: 'Create invitation' }).click();
  const link = await page.getByLabel('Invitation link').inputValue();
  await page.getByLabel('Invitation link').evaluate((input: HTMLInputElement) => { input.value = ''; input.removeAttribute('value'); });
  const id = await page.locator('article').last().locator('input[name=id]').inputValue();
  let release!: () => void, blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });
  try {
    await page.route(pageModule('settings/household'), async route => { blocked(); await gate; await route.continue(); });
    await page.goto('/settings/household', { waitUntil: 'commit' });
    await requested;
    const pending = page.locator(`article:has(input[value="${id}"])`);
    await pending.getByText('Revoke invitation', { exact: true }).click();
    await expect(pending.getByText('This link will stop working.')).toBeVisible();
    release();
    await hydrated(page);
    await expect(pending.getByText('This link will stop working.')).toBeVisible();
    await pending.getByRole('button', { name: 'Confirm revoke' }).click();
  } finally { release(); }
  await expect(page.getByRole('status')).toHaveText('Invitation revoked.');
  await expect(page.locator(`article:has(input[value="${id}"])`)).toHaveCount(0);
  const context = await browser.newContext();
  try {
    const invitee = await context.newPage();
    await openInvitation(invitee, link);
    await invitee.getByLabel('Name').fill('Revoked Invitee');
    await invitee.getByLabel('Email').fill(`revoked-invitee-${tag}@example.test`);
    await invitee.getByLabel('Password').fill(passwordFor(tag));
    await invitee.getByRole('button', { name: 'Create account' }).click();
    await expect(invitee.getByRole('alert')).toContainText('been revoked');
  } finally { await context.close(); }
});

test('invitation routes enforce revocation authorization, origin and privacy headers', async ({ request, browser }) => {
  const household = await homeHousehold();
  const away = await awayHousehold();
  const origin = 'http://127.0.0.1:4173';
  const headers = { origin, accept: 'application/json', 'x-sveltekit-action': 'true' };
  // Use a real pending record for each negative authorization request.
  const parent = await browser.newContext();
  try {
    await signInAs(parent, household.members['Sample Parent']);
    const page = await parent.newPage();
    await page.goto('/settings/household');
    await expect(page.getByRole('heading', { name: 'Household access' })).toBeVisible();
    await page.getByRole('button', { name: 'Create invitation' }).click();
    await expect(page.getByLabel('Invitation link')).toBeVisible();
    await page.getByLabel('Invitation link').evaluate((input: HTMLInputElement) => { input.value = ''; input.removeAttribute('value'); });
    const id = await page.locator('article').last().locator('input[name=id]').inputValue();
    const anonymous = await request.post('/settings/household?/revoke', { headers, form: { id }, maxRedirects: 0 });
    expect(await anonymous.json()).toMatchObject({ type: 'redirect', status: 303, location: '/sign-in' });
    for (const [member, isChild] of [[household.members['Sample Kid'], true], [away.members['Other Parent'], false]] as const) {
      await apiSignIn(request, member);
      expect((await request.get('/dashboard')).status()).toBe(200);
      const denied = await request.post('/settings/household?/revoke', { headers, form: { id } });
      expect(denied.status()).toBe(isChild ? 403 : 400);
      expect((await denied.json()).type).toBe(isChild ? 'error' : 'failure');
      await request.post('/api/auth/sign-out', { headers: { origin }, data: {} });
    }
    for (const action of ['invite', 'revoke']) {
      const denied = await parent.request.post(`${origin}/settings/household?/${action}`, { headers: { ...headers, origin: 'https://untrusted.example.test' }, form: { role: 'kid', id } });
      expect(denied.status()).toBe(403);
    }
    const accept = await request.post('/accept-invitation', { headers: { ...headers, origin: 'https://untrusted.example.test' }, form: { token: 'a'.repeat(43) } });
    expect(accept.status()).toBe(403);
    for (const path of ['/settings/household', '/accept-invitation']) {
      const response = await parent.request.get(`${origin}${path}`);
      expect(response.status()).toBe(200);
      expect(response.headers()['cache-control']).toBe('no-store');
      expect(response.headers()['referrer-policy']).toBe('origin');
    }
    const revoked = await parent.request.post(`${origin}/settings/household?/revoke`, { headers, form: { id } });
    expect(await revoked.json()).toMatchObject({ type: 'success', status: 200 });
  } finally { await parent.close(); }
});
