// e2e-isolation: fresh-households
import { expect, test } from '@playwright/test';
import { settle } from './support/navigation';
import { freshHousehold } from './support/households';

/** A parent and a child, so shared events, chores and display choices start empty in every test. */
const displayHousehold = () => freshHousehold({ name: 'Display household', members: [{ name: 'Sample Parent', role: 'parent' }, { name: 'Sample Kid', role: 'kid' }] });

test('pausing and resuming discards a refresh started before the pause', async ({ page }) => {
  const household = await displayHousehold();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Kid'].email);
  await page.getByLabel('Password').fill(household.members['Sample Kid'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  await page.clock.install();
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let started!: () => void;
  const requested = new Promise<void>(resolve => { started = resolve; });
  await page.route('**/display/data', async route => {
    const response = await route.fetch();
    const body = await response.json();
    started();
    await held;
    await route.fulfill({ response, json: { ...body, today: '2000-01-01' } }).catch(() => {});
  });
  await page.goto('/display');
  await expect(page.getByRole('button', { name: 'Pause automatic updates' })).toBeEnabled();
  await page.clock.fastForward(60_000);
  await requested;
  await page.getByRole('button', { name: 'Pause automatic updates' }).click();
  await page.getByRole('button', { name: 'Resume automatic updates' }).click();
  const response = page.waitForResponse('**/display/data');
  release();
  await response;
  await page.clock.runFor(100);
  await expect(page.getByRole('button', { name: 'Pause automatic updates' })).toBeVisible();
  await expect(page.getByText('2000-01-01', { exact: false })).toHaveCount(0);
});

test('a stalled refresh reports a connection problem and later recovers', async ({ page }) => {
  const household = await displayHousehold();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Kid'].email);
  await page.getByLabel('Password').fill(household.members['Sample Kid'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  await page.clock.install();
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let started!: () => void;
  const requested = new Promise<void>(resolve => { started = resolve; });
  let requests = 0;
  await page.route('**/display/data', async route => {
    requests++;
    if (requests === 1) {
      started();
      await held;
      await route.abort().catch(() => {});
    } else {
      await route.continue();
    }
  });
  try {
    await page.goto('/display');
    await expect(page.getByRole('button', { name: 'Pause automatic updates' })).toBeEnabled();
    await page.clock.fastForward(60_000);
    await requested;
    await page.clock.runFor(15_000);
    await expect(page.getByRole('status')).toContainText('Unable to update the display');
    const response = page.waitForResponse('**/display/data');
    await page.clock.fastForward(60_000);
    await response;
    await expect(page.getByRole('status')).toHaveCount(0);
  } finally { release(); }
});

test('a parent explicitly shares an event and changes appear on the family display', async ({ page }, testInfo) => {
  const household = await displayHousehold();
  const title = `Synthetic shared event ${testInfo.repeatEachIndex}`;
  const updated = `Updated synthetic event ${testInfo.repeatEachIndex}`;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const anonymous = await page.request.get('/display', { maxRedirects: 0 });
  expect(anonymous.status()).toBe(303);
  expect(anonymous.headers().location).toBe('/sign-in');
  const anonymousData = await page.request.get('/display/data', { maxRedirects: 0 });
  expect(anonymousData.status()).toBe(303);
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  const created = await page.request.post('/calendar?/saveEvent', { form: { title, date: today, allDay: 'on' }, headers: { origin: 'http://127.0.0.1:4173' } });
  expect(await created.json()).toMatchObject({ type: 'redirect', status: 303 });
  const initialDisplay = await page.goto('/display');
  expect(await initialDisplay?.text()).not.toContain(title);
  await expect(page.locator('meta[http-equiv="refresh" i]')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Refresh display' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Family display' })).toBeVisible();
  const todaySection = page.getByRole('region', { name: "Today's events" });
  await expect(page.locator('body')).not.toContainText(title);
  await page.getByRole('link', { name: 'Choose what to share' }).click();
  await settle(page);
  const sharing = page.getByRole('region', { name: 'Choose what to share' });
  const event = sharing.getByRole('article').filter({ hasText: title });
  const id = await event.locator('input[name="id"]').inputValue();
  await event.getByRole('button', { name: 'Show on display' }).click();
  await expect(event.getByRole('button', { name: 'Remove from display' })).toBeVisible();
  await page.clock.install();
  await page.getByRole('link', { name: 'View family display' }).click();
  await settle(page);
  await expect(todaySection.getByText(title)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause automatic updates' })).toBeEnabled();
  const change = await page.request.post('/calendar?/saveEvent', { form: { id, title: updated, date: today, allDay: 'on' }, headers: { origin: 'http://127.0.0.1:4173' } });
  expect(await change.json()).toMatchObject({ type: 'redirect', status: 303 });
  await page.clock.fastForward(60_000);
  await expect(todaySection.getByText(updated)).toBeVisible();
  await page.getByRole('button', { name: 'Pause automatic updates' }).click();
  const pausedChange = await page.request.post('/calendar?/saveEvent', { form: { id, title, date: today, allDay: 'on' }, headers: { origin: 'http://127.0.0.1:4173' } });
  expect(await pausedChange.json()).toMatchObject({ type: 'redirect', status: 303 });
  await page.clock.fastForward(60_000);
  await expect(todaySection.getByText(updated)).toBeVisible();
  await page.getByRole('button', { name: 'Resume automatic updates' }).click();
  await page.clock.fastForward(60_000);
  await expect(todaySection.getByText(title)).toBeVisible();
  await page.context().setOffline(true);
  try {
    await page.clock.fastForward(60_000);
    await expect(page.getByRole('status')).toContainText('Unable to update the display');
  } finally { await page.context().setOffline(false); }
  await page.clock.fastForward(60_000);
  await expect(page.getByRole('status')).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: testInfo.outputPath('display-landscape.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: testInfo.outputPath('display-mobile.png'), fullPage: true });
  await page.goto(`/calendar?date=${today}&view=day`);
  const calendarEvent = page.getByRole('article').filter({ hasText: title });
  await calendarEvent.getByText('Edit event').click();
  await calendarEvent.getByLabel('Event title').fill(updated);
  await calendarEvent.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('article').filter({ hasText: updated })).toBeVisible();
  await page.goto('/display');
  await expect(todaySection.getByText(updated)).toBeVisible();
  await expect(todaySection.getByText(title, { exact: true })).toHaveCount(0);
});

test('children cannot manage display settings and responses are private', async ({ page }, testInfo) => {
  const household = await displayHousehold();
  const title = `Synthetic private fixture ${testInfo.repeatEachIndex}`;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  const created = await page.request.post('/calendar?/saveEvent', { form: { title, date: today, allDay: 'on' }, headers: { origin: 'http://127.0.0.1:4173' } });
  expect(await created.json()).toMatchObject({ type: 'redirect', status: 303 });
  await page.goto('/display/settings');
  const fixture = page.getByRole('article').filter({ hasText: title });
  const id = await fixture.locator('input[name="id"]').inputValue();
  const forged = await page.request.post('/display/settings?/share', { form: { kind: 'event', id, visible: 'yes' }, headers: { origin: 'https://attacker.example.test' } });
  expect(forged.status()).toBe(403);
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome home' })).toBeVisible();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Kid'].email);
  await page.getByLabel('Password').fill(household.members['Sample Kid'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  const display = await page.request.get('/display');
  expect(display.status()).toBe(200);
  expect(display.headers()['cache-control']).toContain('no-store');
  const data = await page.request.get('/display/data');
  expect(data.status()).toBe(200);
  expect(data.headers()['cache-control']).toContain('no-store');
  expect(await data.text()).not.toContain(title);
  expect((await page.request.get('/display/settings')).status()).toBe(403);
  const change = await page.request.post('/display/settings?/share', { form: { kind: 'event', id, visible: 'yes' }, headers: { origin: 'http://127.0.0.1:4173' } });
  expect(change.status()).toBe(403);
});

test('a selected chore shows its current progress without displaying its reward', async ({ page }, testInfo) => {
  const household = await displayHousehold();
  const title = `Synthetic display chore ${testInfo.repeatEachIndex}`;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  const add = page.locator('details').filter({ has: page.getByText('Add a chore', { exact: true }) });
  await add.getByText('Add a chore', { exact: true }).click();
  await add.getByLabel('Chore title').fill(title);
  await add.getByLabel('Assigned child').selectOption({ label: 'Sample Kid' });
  await add.getByLabel('Due date').fill(today);
  await add.getByLabel('Reward in dollars').fill('2.00');
  await add.getByRole('button', { name: 'Add chore' }).click();
  await expect(page.getByRole('article').filter({ hasText: title })).toBeVisible();
  await page.goto('/display/settings');
  const choice = page.getByRole('article').filter({ hasText: title });
  await choice.getByRole('button', { name: 'Show on display' }).click();
  await expect(choice.getByRole('button', { name: 'Remove from display' })).toBeVisible();
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Welcome home' })).toBeVisible();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Kid'].email);
  await page.getByLabel('Password').fill(household.members['Sample Kid'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  const chore = page.getByRole('article').filter({ hasText: title });
  await chore.getByRole('button', { name: 'Mark complete' }).click();
  await expect(chore.getByText('Waiting for parent verification')).toBeVisible();
  const response = await page.goto('/display');
  const displayChore = page.getByRole('region', { name: 'Shared chores' }).getByRole('article').filter({ hasText: title });
  await expect(displayChore.getByText('Waiting for a parent')).toBeVisible();
  expect(await response?.text()).not.toContain('$2.00');
});

test('weather unavailability leaves the rest of the family display usable', async ({ page }, testInfo) => {
  const household = await displayHousehold();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Kid'].email);
  await page.getByLabel('Password').fill(household.members['Sample Kid'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  await page.goto('/display');
  const weather = page.getByRole('region', { name: 'Weather' });
  await expect(weather.getByRole('heading', { name: 'Weather' })).toBeVisible();
  await expect(weather.getByText('Weather is unavailable right now.')).toBeVisible();
  for (const name of ["Today's events", 'Upcoming events', 'Shared chores', "Tonight's dinner"]) {
    await expect(page.getByRole('region', { name })).toBeVisible();
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: testInfo.outputPath('display-weather-unavailable-landscape.png'), fullPage: true });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: testInfo.outputPath('display-weather-unavailable-mobile.png'), fullPage: true });
});

test('a refreshed forecast shows zero degrees, missing lows, and an older forecast notice', async ({ page }, testInfo) => {
  const household = await displayHousehold();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Kid'].email);
  await page.getByLabel('Password').fill(household.members['Sample Kid'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const weather = page.getByRole('region', { name: 'Weather' });
  await page.clock.install();
  await page.goto('/display');
  await expect(weather.getByText('Weather is unavailable right now.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause automatic updates' })).toBeEnabled();
  let refresh = 0;
  const stale = {
    status: 'available',
    timeZone: 'America/Chicago',
    temperatureF: 0,
    description: 'Cold and clear',
    highF: 12,
    lowF: null,
    fresh: false,
    stale: true,
    fetchedAt: '2026-11-01T13:44:42.000Z',
    forecastUpdatedAt: '2026-11-01T13:26:32.000Z',
    retrievedAtLabel: 'Nov 1, 7:44 AM',
    forecastUpdatedLabel: 'Nov 1, 7:26 AM'
  };
  const fresh = {
    status: 'available',
    timeZone: 'America/Chicago',
    temperatureF: 55,
    description: 'Patchy Fog',
    highF: 66,
    lowF: 58,
    fresh: true,
    stale: false,
    fetchedAt: '2026-11-01T13:54:42.000Z',
    forecastUpdatedAt: '2026-11-01T13:46:32.000Z',
    retrievedAtLabel: 'Nov 1, 7:54 AM',
    forecastUpdatedLabel: 'Nov 1, 7:46 AM'
  };
  await page.route('**/display/data', async route => {
    const next = refresh === 0 ? stale : fresh;
    refresh++;
    await route.fulfill({ json: { today, timezone: 'America/Chicago', events: [], chores: [], meals: [], canManage: false, weather: next } });
  });
  await page.clock.fastForward(60_000);
  await expect(weather.getByText('0°F', { exact: true })).toBeVisible();
  await expect(weather.getByText('Cold and clear')).toBeVisible();
  await expect(weather.getByText('High 12°F')).toBeVisible();
  await expect(weather).not.toContainText('Low ');
  await expect(weather.getByText('Older forecast. Retrieved Nov 1, 7:44 AM.')).toBeVisible();
  await expect(weather.getByRole('link', { name: 'NOAA / National Weather Service' })).toBeVisible();
  await expect(weather).not.toContainText('Live');
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: testInfo.outputPath('display-weather-stale-landscape.png'), fullPage: true });
  await page.clock.fastForward(60_000);
  await expect(weather.getByText('55°F', { exact: true })).toBeVisible();
  await expect(weather.getByText('High 66°F')).toBeVisible();
  await expect(weather.getByText('Low 58°F')).toBeVisible();
  await expect(weather.getByText('Patchy Fog')).toBeVisible();
  await expect(weather).not.toContainText('Older forecast');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: testInfo.outputPath('display-weather-fresh-mobile.png'), fullPage: true });
});

test('manual display refresh works without JavaScript', async ({ page, browser }) => {
  const household = await displayHousehold();
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Kid'].email);
  await page.getByLabel('Password').fill(household.members['Sample Kid'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: "Sample Kid's My Day" })).toBeVisible();
  const context = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() });
  try {
    const display = await context.newPage();
    await display.goto('/display');
    await expect(display.getByRole('button', { name: 'Pause automatic updates' })).toBeDisabled();
    await display.getByRole('link', { name: 'Refresh display' }).click();
    await settle(display);
    await expect(display.getByRole('heading', { name: 'Family display' })).toBeVisible();
  } finally { await context.close(); }
});

test('sharing choices stay within the display window while older selections remain removable', async ({ page }, testInfo) => {
  const household = await displayHousehold();
  const stamp = `${Date.now()}-${testInfo.repeatEachIndex}`;
  const moved = `Synthetic moved shared event ${stamp}`;
  const old = `Synthetic old unshared event ${stamp}`;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const origin = 'http://127.0.0.1:4173';
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(household.members['Sample Parent'].email);
  await page.getByLabel('Password').fill(household.members['Sample Parent'].password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Parent' })).toBeVisible();
  for (const [title, date] of [[moved, today], [old, '2020-01-15']]) {
    const created = await page.request.post('/calendar?/saveEvent', { form: { title, date, allDay: 'on' }, headers: { origin } });
    expect(await created.json()).toMatchObject({ type: 'redirect', status: 303 });
  }
  await page.goto('/display/settings');
  const sharing = page.getByRole('region', { name: 'Choose what to share' });
  const outside = page.getByRole('region', { name: 'Shared outside this window' });
  await expect(sharing.getByRole('heading', { name: 'Events' })).toBeVisible();
  await expect(page.locator('body')).not.toContainText(old);
  const current = sharing.getByRole('article').filter({ hasText: moved });
  const id = await current.locator('input[name="id"]').inputValue();
  await current.getByRole('button', { name: 'Show on display' }).click();
  await expect(current.getByRole('button', { name: 'Remove from display' })).toBeVisible();
  await expect(outside.getByRole('article').filter({ hasText: moved })).toHaveCount(0);

  // The shared event leaves the window; the selection moves to the removable list.
  const change = await page.request.post('/calendar?/saveEvent', { form: { id, title: moved, date: '2020-01-16', allDay: 'on' }, headers: { origin } });
  expect(await change.json()).toMatchObject({ type: 'redirect', status: 303 });
  await page.goto('/display/settings');
  await expect(sharing.getByRole('article').filter({ hasText: moved })).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText(old);
  const past = outside.getByRole('article').filter({ hasText: moved });
  await expect(past.getByText('2020-01-16')).toBeVisible();
  expect(await past.locator('form').getAttribute('action')).toMatch(/^\?\/share&household=[^&]+&sharedPage=1$/);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: testInfo.outputPath('display-settings-bounded-mobile.png'), fullPage: true });
  await past.getByRole('button', { name: 'Remove from display' }).click();
  await expect(page.getByRole('status')).toHaveText('Display updated.');
  await expect(outside.getByRole('article').filter({ hasText: moved })).toHaveCount(0);
  await expect(sharing.getByRole('article').filter({ hasText: moved })).toHaveCount(0);
  const data = await page.request.get('/display/data');
  expect(await data.text()).not.toContain(moved);
});
