// e2e-isolation: fresh-households
import { expect, test, type Browser, type Page } from '@playwright/test';
import { hydrated, settle } from './support/navigation';
import { pageModule } from './support/modules';
import { freshHousehold, type SeededMember } from './support/households';

/** A parent, a child and a disabled parent, so expenses and payments start empty in every test. */
const expenseHousehold = () => freshHousehold({
  name: 'Expense household',
  members: [{ name: 'Expense Parent', role: 'parent' }, { name: 'Expense Kid', role: 'kid' }, { name: 'Disabled Expense Parent', role: 'parent', disabled: true }]
});

async function signIn(page: Page, member: SeededMember) {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(member.email);
  await page.getByLabel('Password').fill(member.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

function dateAfter(days: number) {
  const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const date = new Date(local + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function parentPage(browser: Browser, parent: SeededMember, width: number, javaScriptEnabled = true) {
  const authenticated = await browser.newContext();
  await signIn(await authenticated.newPage(), parent);
  const storageState = await authenticated.storageState();
  await authenticated.close();
  const context = await browser.newContext({ viewport: { width, height: 850 }, javaScriptEnabled, storageState });
  const page = await context.newPage();
  return { context, page };
}

test('parent plans a one-off expense, records payment and reverses it with native forms on a phone', async ({ browser }, testInfo) => {
  const household = await expenseHousehold();
  const { context, page } = await parentPage(browser, household.members['Expense Parent'], 375, false);
  try {
    await page.goto('/expenses?days=90');
    await expect(page.getByRole('heading', { name: 'Expenses', exact: true })).toBeVisible();
    await page.getByText('Add expense', { exact: true }).click();
    const add = page.getByRole('form', { name: 'Add expense' });
    await add.getByLabel('Title').fill('Synthetic phone internet');
    await add.getByLabel('Planned amount').fill('70.001');
    await add.getByLabel('Due date').fill(dateAfter(35));
    await add.getByLabel('Notes').fill('Synthetic bill note');
    await add.getByRole('button', { name: 'Save expense' }).click();
    await expect(page.getByRole('alert')).toContainText('amount');
    await expect(add.getByLabel('Title')).toHaveValue('Synthetic phone internet');
    await expect(add.getByLabel('Notes')).toHaveValue('Synthetic bill note');
    await expect(add.getByLabel('Due date')).toHaveValue(dateAfter(35));
    await expect(page).toHaveURL(/days=90/);
    await add.getByLabel('Planned amount').fill('70');
    await add.getByRole('button', { name: 'Save expense' }).click();
    const bill = page.getByRole('region', { name: 'Upcoming expenses' }).getByRole('article').filter({ hasText: 'Synthetic phone internet' });
    await expect(bill).toContainText('$70.00');
    await expect(page).toHaveURL(/days=90/);
    await bill.getByText('Record paid', { exact: true }).click();
    const pay = bill.getByRole('form', { name: 'Record payment' });
    await pay.getByLabel('Actual payment date').fill(dateAfter(1));
    await pay.getByLabel('Actual paid amount').fill('69.50');
    await pay.getByLabel('Payment note').fill('Synthetic receipt');
    await pay.getByRole('button', { name: 'Save payment' }).click();
    await expect(page.getByRole('alert')).toContainText('future');
    await expect(pay.getByLabel('Actual paid amount')).toHaveValue('69.50');
    await expect(pay.getByLabel('Payment note')).toHaveValue('Synthetic receipt');
    await pay.getByLabel('Actual payment date').fill(dateAfter(0));
    await pay.getByRole('button', { name: 'Save payment' }).click();
    await expect(bill).toContainText('Recorded paid');
    const history = page.getByRole('region', { name: 'Payment history' });
    const receipt = history.getByRole('article').filter({ hasText: 'Synthetic phone internet' });
    await expect(receipt).toContainText('$69.50');
    await page.screenshot({ path: testInfo.outputPath('expenses-mobile.png'), fullPage: true });
    await receipt.getByText('Reverse payment', { exact: true }).click();
    await receipt.getByLabel('Reason').fill('Wrong receipt');
    await receipt.getByRole('button', { name: 'Confirm reversal' }).click();
    await expect(receipt).toContainText('Wrong receipt');
    await expect(receipt).toContainText('Reversed');
    await expect(bill).toContainText('Upcoming');
  } finally { await context.close(); }
});

test('monthly expenses survive delayed hydration and support skip, pause, resume and end', async ({ browser }, testInfo) => {
  const household = await expenseHousehold();
  const { context, page } = await parentPage(browser, household.members['Expense Parent'], 1280);
  let release!: () => void;
  let blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });
  const title = 'Synthetic desktop insurance';
  try {
    await page.route(pageModule('expenses'), async route => { blocked(); await gate; await route.continue(); });
    await page.goto('/expenses?days=90', { waitUntil: 'commit' });
    await requested;
    await page.getByText('Add expense', { exact: true }).click();
    const add = page.getByRole('form', { name: 'Add expense' });
    await add.getByLabel('Title').fill(title);
    await add.getByLabel('Planned amount').fill('420');
    await add.getByLabel('Frequency').selectOption('monthly');
    await add.getByLabel('Due date').fill(dateAfter(4));
    await add.getByLabel('Notes').fill('Synthetic policy note');
    await add.getByLabel('Payee').fill('Synthetic provider');
    release();
    await hydrated(page);
    await expect(add.getByLabel('Title')).toHaveValue(title);
    await expect(add.getByLabel('Frequency')).toHaveValue('monthly');
    await add.getByRole('button', { name: 'Save expense' }).click();
    const upcoming = page.getByRole('region', { name: 'Upcoming expenses' });
    const occurrences = upcoming.getByRole('article').filter({ hasText: title });
    const first = occurrences.filter({ has: page.locator('time[datetime="' + dateAfter(4) + '"]') });
    await expect(first).toContainText('$420.00');
    await expect(first).toContainText('Synthetic provider');
    await expect(first).toContainText('Synthetic policy note');
    await expect(occurrences).toHaveCount(3);
    const plan = page.getByRole('region', { name: 'Expense plans' }).getByRole('article').filter({ hasText: title });
    await plan.getByText('Edit expense', { exact: true }).click();
    const edit = plan.getByRole('form', { name: 'Edit ' + title });
    await edit.getByLabel('Planned amount').fill('422');
    await edit.getByRole('button', { name: 'Save expense' }).click();
    await expect(first).toContainText('$422.00');
    await first.getByText('Record paid', { exact: true }).click();
    const pay = first.getByRole('form', { name: 'Record payment' });
    await pay.getByRole('button', { name: 'Save payment' }).click();
    await expect(first).toContainText('Recorded paid');
    const next = occurrences.filter({ hasNotText: 'Recorded paid' });
    const nextDate = await next.locator('time').evaluateAll(elements => elements.map(element => element.getAttribute('datetime')).sort()[0]);
    const skipped = next.filter({ has: page.locator('time[datetime="' + nextDate + '"]') });
    await skipped.getByRole('button', { name: 'Skip this occurrence' }).click();
    await expect(occurrences).toHaveCount(2);
    await plan.getByRole('button', { name: 'Pause recurrence' }).click();
    await expect(plan).toContainText('Paused');
    await expect(occurrences).toHaveCount(0);
    const receipt = page.getByRole('region', { name: 'Payment history' }).getByRole('article').filter({ hasText: title });
    await expect(receipt).toContainText('Recorded paid');
    await plan.getByRole('button', { name: 'Resume recurrence' }).click();
    await expect(plan).toContainText('Active');
    await expect(occurrences).toHaveCount(2);
    await expect(skipped).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('expenses-desktop.png'), fullPage: true });
    await plan.getByText('End recurrence', { exact: true }).click();
    await plan.getByRole('button', { name: 'Confirm end' }).click();
    await expect(plan).toContainText('Ended');
    await expect(occurrences).toHaveCount(0);
    await expect(receipt).toContainText('Recorded paid');
  } finally { release(); await context.close(); }
});

test('expense loads and actions stay within active parent households', async ({ playwright }) => {
  const household = await expenseHousehold();
  const origin = 'http://127.0.0.1:4173';
  const headers = { origin, accept: 'application/json', 'x-sveltekit-action': 'true' };
  const elsewhere = await freshHousehold({ members: [{ name: 'Other Parent', role: 'parent' }] });
  const accounts: (SeededMember | null)[] = [null, household.members['Expense Parent'], household.members['Expense Kid'], elsewhere.members['Other Parent'], household.members['Disabled Expense Parent']];
  const clients = [];
  try {
    for (const account of accounts) {
      const client = await playwright.request.newContext({ baseURL: origin });
      clients.push(client);
      if (!account) continue;
      const login = await client.post('/api/auth/sign-in/email', { headers: { origin }, data: { email: account.email, password: account.password } });
      expect(login.status()).toBe(account.disabled ? 401 : 200);
      if (!account.disabled) expect((await client.get('/dashboard', { maxRedirects: 0 })).status()).toBe(200);
    }
    const [anonymous, parent, child, other, disabled] = clients;
    const pairedDisplay = await playwright.request.newContext({ baseURL: origin });
    clients.push(pairedDisplay);
    const pairing = await parent.post('/settings/displays?/create', { headers, form: { label: 'Synthetic expense access display' } });
    expect(pairing.status()).toBe(200);
    const pairingResult = await pairing.json();
    expect(pairingResult.type).toBe('success');
    const code = pairingResult.data.match(/(?:[A-Z2-9]{4}-){5}[A-Z2-9]{4}/)?.[0];
    expect(code).toBeTruthy();
    const pair = await pairedDisplay.post('/display/pair', { headers, form: { code: code ?? '' }, maxRedirects: 0 });
    expect(await pair.json()).toMatchObject({ type: 'redirect', status: 303 });
    expect((await pairedDisplay.get('/display/data')).status()).toBe(200);
    const form = { title: 'Private synthetic expense', dueDate: dateAfter(2), cadence: 'once', amount: '20.55', notes: 'Private synthetic note' };
    const create = await parent.post('/expenses?/save', { headers, form });
    expect(await create.json()).toMatchObject({ type: 'redirect', status: 303 });
    const view = await parent.get('/expenses');
    expect(view.headers()['cache-control']).toBe('no-store');
    const html = await view.text();
    expect(html).toContain(form.title);
    const bill = html.split('<article').find(article => article.includes(form.title));
    const id = /name="id" value="([0-9a-f-]{36})"/.exec(bill ?? '')?.[1];
    expect(id).toBeTruthy();

    const unauthenticated = await anonymous.post('/expenses?/save', { headers, form });
    expect(await unauthenticated.json()).toMatchObject({ type: 'redirect', status: 303, location: '/sign-in' });
    expect((await anonymous.get('/expenses', { maxRedirects: 0 })).status()).toBe(303);
    expect((await pairedDisplay.get('/expenses', { maxRedirects: 0 })).status()).toBe(303);
    expect(await (await pairedDisplay.post('/expenses?/save', { headers, form })).json()).toMatchObject({ type: 'redirect', status: 303, location: '/sign-in' });
    expect(await (await pairedDisplay.get('/display/data')).text()).not.toContain(form.notes);
    const childDenied = await child.get('/expenses', { maxRedirects: 0 });
    expect(childDenied.status()).toBe(403);
    expect(childDenied.headers()['cache-control']).toBe('no-store');
    expect(await childDenied.text()).not.toContain(form.title);
    const childAction = await child.post('/expenses?/save', { headers, form });
    expect(childAction.status()).toBe(403);
    expect(await childAction.json()).toMatchObject({ type: 'error' });
    const disabledDenied = await disabled.get('/expenses', { maxRedirects: 0 });
    expect(disabledDenied.status()).toBe(303);
    expect(disabledDenied.headers()['location']).toBe('/sign-in');
    expect(await (await disabled.post('/expenses?/save', { headers, form })).json()).toMatchObject({ type: 'redirect', status: 303, location: '/sign-in' });
    const otherView = await other.get('/expenses?household=foreign');
    expect(otherView.status()).toBe(200);
    expect(await otherView.text()).not.toContain(form.notes);
    const update = await other.post('/expenses?/save', { headers, form: { ...form, id: id ?? '', title: 'Wrong household' } });
    expect(await update.json()).toMatchObject({ type: 'failure', status: 400 });
    const after = await parent.get('/expenses');
    expect(await after.text()).toContain(form.title);
    const crossOrigin = await parent.post('/expenses?/save', { headers: { ...headers, origin: 'https://elsewhere.example.test' }, form });
    expect(crossOrigin.status()).toBe(403);
  } finally { await Promise.all(clients.map(client => client.dispose())); }
});

async function beforeExpenseHydration(page: Page, url: string, edit: () => Promise<void>) {
  let release!: () => void;
  let blocked!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const requested = new Promise<void>(resolve => { blocked = resolve; });
  const module = pageModule('expenses');
  await page.route(module, async route => { blocked(); await gate; await route.continue(); });
  try {
    await page.goto(url, { waitUntil: 'commit' });
    await requested;
    await edit();
    release();
    await page.waitForLoadState('load');
    await hydrated(page);
  } finally {
    release();
    await page.unroute(module);
  }
}

test('the dashboard links to expenses for parents only', async ({ page }) => {
  const household = await expenseHousehold();
  await signIn(page, household.members['Expense Kid']);
  await expect(page.getByRole('heading', { name: /My Day/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Expenses', exact: true })).toHaveCount(0);
});

test('a parent reaches expenses from the dashboard and retains a range set before hydration', async ({ page }) => {
  const household = await expenseHousehold();
  await signIn(page, household.members['Expense Parent']);
  await page.getByRole('link', { name: 'Expenses', exact: true }).click();
  await settle(page);
  await expect(page.getByRole('heading', { name: 'Expenses', exact: true })).toBeVisible();
  const filter = page.getByRole('form', { name: 'Expense date range' });
  const date = dateAfter(5);
  await beforeExpenseHydration(page, '/expenses', async () => {
    await filter.getByLabel('Start date').fill(date);
    await filter.getByLabel('Range').selectOption('90');
  });
  await filter.getByRole('button', { name: 'Show expenses' }).click();
  await settle(filter);
  await expect(page).toHaveURL('/expenses?date=' + date + '&days=90');
  await expect(filter.getByLabel('Start date')).toHaveValue(date);
  await expect(filter.getByLabel('Range')).toHaveValue('90');
});

test('edit, payment and reversal retain pre-hydration changes and recover rejected entries', async ({ page }) => {
  const household = await expenseHousehold();
  await signIn(page, household.members['Expense Parent']);
  const original = 'Synthetic movable bill';
  const renamed = 'Synthetic moved bill';
  const start = dateAfter(1);
  const newDate = dateAfter(100);
  const range = '/expenses?days=90&date=' + start;
  await page.goto(range);
  await page.getByText('Add expense', { exact: true }).click();
  const add = page.getByRole('form', { name: 'Add expense' });
  await add.getByLabel('Title').fill(original);
  await add.getByLabel('Planned amount').fill('50');
  await add.getByRole('button', { name: 'Save expense' }).click();
  const upcoming = page.getByRole('region', { name: 'Upcoming expenses' });
  await expect(upcoming.getByRole('heading', { name: original })).toBeVisible();

  const plans = page.getByRole('region', { name: 'Expense plans' });
  const plan = plans.getByRole('article').filter({ hasText: original });
  const edit = plan.getByRole('form', { name: 'Edit ' + original });
  const title = edit.getByLabel('Title');
  await beforeExpenseHydration(page, range, async () => {
    await plan.getByText('Edit expense', { exact: true }).click();
    await edit.getByLabel('Due date').fill(newDate);
    await edit.getByLabel('Planned amount').fill('51.005');
    await edit.getByLabel('Notes').fill('Edited before hydration');
    await title.selectText();
  });
  expect(await title.evaluate((element: HTMLInputElement) => [element.selectionStart, element.selectionEnd])).toEqual([0, original.length]);
  await page.keyboard.insertText(renamed);
  await edit.getByRole('button', { name: 'Save expense' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'planned amount' })).toBeVisible();
  await expect(title).toHaveValue(renamed);
  await expect(edit.getByLabel('Due date')).toHaveValue(newDate);
  await expect(edit.getByLabel('Notes')).toHaveValue('Edited before hydration');
  expect(new URL(page.url()).searchParams.get('date')).toBe(start);
  await edit.getByLabel('Planned amount').fill('51');
  await edit.getByRole('button', { name: 'Save expense' }).click();
  const bill = upcoming.getByRole('article').filter({ hasText: renamed });
  await expect(bill).toContainText('$51.00');
  await expect(bill).toContainText('Edited before hydration');
  await expect(bill.locator('time')).toHaveAttribute('datetime', newDate);
  expect(new URL(page.url()).searchParams.get('date')).toBe(newDate);

  const movedRange = '/expenses?days=90&date=' + newDate;
  const pay = bill.getByRole('form', { name: 'Record payment' });
  await beforeExpenseHydration(page, movedRange, async () => {
    await bill.getByText('Record paid', { exact: true }).click();
    await pay.getByLabel('Actual payment date').fill(dateAfter(1));
    await pay.getByLabel('Actual paid amount').fill('52.25');
    await pay.getByLabel('Payment note').fill('Receipt entered before hydration');
  });
  await pay.getByRole('button', { name: 'Save payment' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'future' })).toBeVisible();
  await expect(pay.getByLabel('Actual payment date')).toHaveValue(dateAfter(1));
  await expect(pay.getByLabel('Actual paid amount')).toHaveValue('52.25');
  await expect(pay.getByLabel('Payment note')).toHaveValue('Receipt entered before hydration');
  await pay.getByLabel('Actual payment date').fill(dateAfter(0));
  await pay.getByRole('button', { name: 'Save payment' }).click();
  const receipt = page.getByRole('region', { name: 'Payment history' }).getByRole('article').filter({ hasText: renamed });
  await expect(receipt).toContainText('$52.25');
  await expect(receipt).toContainText('Receipt entered before hydration');

  const reverse = receipt.getByRole('form', { name: 'Reverse recorded payment' });
  await beforeExpenseHydration(page, movedRange, async () => {
    await receipt.getByText('Reverse payment', { exact: true }).click();
    await reverse.getByLabel('Reason').fill('   ');
  });
  await reverse.getByRole('button', { name: 'Confirm reversal' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Enter a reason' })).toBeVisible();
  await expect(reverse.getByLabel('Reason')).toHaveValue('   ');
  await reverse.getByLabel('Reason').fill('Wrong receipt for moved bill');
  await reverse.getByRole('button', { name: 'Confirm reversal' }).click();
  await expect(receipt).toContainText('Reversed');
  await expect(receipt).toContainText('Wrong receipt for moved bill');
  await expect(bill).toContainText('Upcoming');
  expect(new URL(page.url()).searchParams.get('date')).toBe(newDate);
});

test('a plan entered with an earlier due date lets a parent dismiss overdue dates it never owed', async ({ browser }, testInfo) => {
  const household = await expenseHousehold();
  const { context, page } = await parentPage(browser, household.members['Expense Parent'], 375, false);
  const title = 'Synthetic backdated rent ' + testInfo.repeatEachIndex;
  try {
    await page.goto('/expenses');
    await page.getByText('Add expense', { exact: true }).click();
    const add = page.getByRole('form', { name: 'Add expense' });
    await add.getByLabel('Title').fill(title);
    await add.getByLabel('Planned amount').fill('1500');
    await add.getByLabel('Due date').fill(dateAfter(-21));
    await add.getByLabel('Frequency').selectOption('weekly');
    await add.getByRole('button', { name: 'Save expense' }).click();
    await expect(page.getByRole('status')).toHaveText('Expense added.');
    // Saving shows the new plan from its first date; the overdue list is relative to today.
    await page.goto('/expenses');
    const overdue = page.getByRole('region', { name: 'Overdue expenses' }).getByRole('article').filter({ hasText: title });
    await expect(overdue).toHaveCount(3);
    const oldest = overdue.filter({ has: page.locator(`time[datetime="${dateAfter(-21)}"]`) });
    await oldest.getByRole('button', { name: 'Skip this occurrence' }).click();
    await expect(page.getByRole('status')).toHaveText('Occurrence skipped.');
    await expect(overdue).toHaveCount(2);
    await expect(overdue.filter({ has: page.locator(`time[datetime="${dateAfter(-21)}"]`) })).toHaveCount(0);
    // A paid overdue date keeps its payment and cannot be skipped.
    const paid = overdue.filter({ has: page.locator(`time[datetime="${dateAfter(-14)}"]`) });
    await paid.getByText('Record paid', { exact: true }).click();
    await paid.getByRole('form', { name: 'Record payment' }).getByRole('button', { name: 'Save payment' }).click();
    await expect(overdue).toHaveCount(1);
    const receipt = page.getByRole('region', { name: 'Payment history' }).getByRole('article').filter({ hasText: title });
    await expect(receipt).toContainText('Recorded paid');
    await expect(receipt.getByRole('button', { name: 'Skip this occurrence' })).toHaveCount(0);
  } finally { await context.close(); }
});
