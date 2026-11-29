import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { bootstrap } from '../src/lib/server/bootstrap';
import { createAuth } from '../src/lib/server/identity';
import { startSeedServer } from './e2e-seed-server';
import { appCommand } from './e2e-app-command';

// Synthetic fixtures only, isolated from developer databases and credentials.
const directory = mkdtempSync(join(tmpdir(), 'fleck-e2e-'));
const config = { dbPath: join(directory, 'fixture.sqlite'), origin: 'http://127.0.0.1:4173', secret: 'synthetic-test-secret-only-not-for-production-1234' };
await bootstrap(config, { name: 'Sample Parent', email: 'parent@example.test', password: 'synthetic-parent-password', household: 'Example' });
const db = new Database(config.dbPath, { fileMustExist: true });
const auth = createAuth(db, { ...config, allowSignUp: true });
const kid = await auth.api.signUpEmail({ body: { name: 'Sample Kid', email: 'kid@example.test', password: 'synthetic-kid-password' } });
const other = await auth.api.signUpEmail({ body: { name: 'Other Kid', email: 'other@example.test', password: 'synthetic-other-password' } });
const payoutKid = await auth.api.signUpEmail({ body: { name: 'Payout Kid', email: 'payout-kid@example.test', password: 'synthetic-payout-kid-password' } });
const balanceKid = await auth.api.signUpEmail({ body: { name: 'Balance Kid', email: 'balance-kid@example.test', password: 'synthetic-balance-kid-password' } });
const stalePayoutOnKid = await auth.api.signUpEmail({ body: { name: 'Stale Payout On Kid', email: 'stale-payout-on@example.test', password: 'synthetic-stale-payout-on-password' } });
const stalePayoutOffKid = await auth.api.signUpEmail({ body: { name: 'Stale Payout Off Kid', email: 'stale-payout-off@example.test', password: 'synthetic-stale-payout-off-password' } });
const multiParent = await auth.api.signUpEmail({ body: { name: 'Multi Parent', email: 'multi-parent@example.test', password: 'synthetic-multi-parent-password' } });
const otherParent = await auth.api.signUpEmail({ body: { name: 'Other Parent', email: 'other-parent@example.test', password: 'synthetic-other-parent-password' } });
const household = db.prepare('SELECT id FROM household').get() as { id: string };
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run('synthetic-other-household', 'Other household');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(kid.user.id, household.id, 'kid');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(other.user.id, household.id, 'kid');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(payoutKid.user.id, household.id, 'kid');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(balanceKid.user.id, household.id, 'kid');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(stalePayoutOnKid.user.id, household.id, 'kid');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(stalePayoutOffKid.user.id, household.id, 'kid');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(otherParent.user.id, 'synthetic-other-household', 'parent');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(multiParent.user.id, household.id, 'parent');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(multiParent.user.id, 'synthetic-other-household', 'parent');
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run('synthetic-failure-household', 'Validation example');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(multiParent.user.id, 'synthetic-failure-household', 'parent');
// Bulk grocery journeys: one household per scenario (e2e/bulk-groceries.spec.ts). The grocery
// list journeys build their own households with freshHousehold() instead.
for (const fixture of [
  { key: 'bulk-a', name: 'Bulk Grocery Parent A', role: 'parent' },
  { key: 'bulk-b', name: 'Bulk Grocery Parent B', role: 'parent' },
  { key: 'bulk-kid', name: 'Bulk Grocery Kid', role: 'kid' },
  { key: 'bulk-live', name: 'Bulk Grocery Live Parent', role: 'parent' }
] as const) {
  const created = await auth.api.signUpEmail({ body: { name: fixture.name, email: `grocery-parent-${fixture.key}@example.test`, password: `synthetic-grocery-parent-${fixture.key}-password` } });
  const householdId = `synthetic-grocery-${fixture.key}-household`;
  db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run(householdId, fixture.name);
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(created.user.id, householdId, fixture.role);
}
db.exec("CREATE TRIGGER reject_synthetic_child_invite BEFORE INSERT ON household_invitation WHEN NEW.household_id = 'synthetic-failure-household' AND NEW.role = 'kid' BEGIN SELECT RAISE(ABORT, 'synthetic invitation failure'); END");
// Member-disable journeys build their own households (e2e/member-disable.spec.ts). Revoke Kid and
// their pending chore remain for display-pairing's forged-request checks.
const revokeKid = await auth.api.signUpEmail({ body: { name: 'Revoke Kid', email: 'revoke-kid@example.test', password: 'synthetic-revoke-kid-password' } });
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(revokeKid.user.id, household.id, 'kid');
const addMembership = db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)');
// Display-pairing journeys: a household with two parents so one can be disabled.
const displayOne = await auth.api.signUpEmail({ body: { name: 'Display Parent One', email: 'display-one@example.test', password: 'synthetic-display-one-password' } });
const displayTwo = await auth.api.signUpEmail({ body: { name: 'Display Parent Two', email: 'display-two@example.test', password: 'synthetic-display-two-password' } });
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run('synthetic-display-household', 'Display household');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(displayOne.user.id, 'synthetic-display-household', 'parent');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(displayTwo.user.id, 'synthetic-display-household', 'parent');
// Multi-household display management: one parent in two households. "A ..." sorts first, so it is
// the default; the journeys manage the second household explicitly.
const displayMulti = await auth.api.signUpEmail({ body: { name: 'Display Multi Parent', email: 'display-multi@example.test', password: 'synthetic-display-multi-password' } });
db.prepare('INSERT INTO household (id, name) VALUES (?, ?), (?, ?)').run('synthetic-display-first', 'A display home', 'synthetic-display-second', 'B display home');
for (const id of ['synthetic-display-first', 'synthetic-display-second']) db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(displayMulti.user.id, id, 'parent');
// The second household's own parent, whose primary household it is, creates its records.
const displaySecondParent = await auth.api.signUpEmail({ body: { name: 'Display Second Parent', email: 'display-second@example.test', password: 'synthetic-display-second-password' } });
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(displaySecondParent.user.id, 'synthetic-display-second', 'parent');
// Checklist readiness journeys use a dedicated household for exact dashboard summaries.
const prepHousehold = 'synthetic-prep-household';
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run(prepHousehold, 'Trip preparation household');
db.prepare('INSERT INTO household_settings (household_id, timezone) VALUES (?, ?)').run(prepHousehold, 'America/Chicago');
for (const [key, name, role] of [
  ['prep-parent', 'Trip Parent', 'parent'],
  ['prep-peer', 'Trip Co-parent', 'parent'],
  ['prep-alex', 'Alex', 'kid'],
  ['prep-riley', 'Riley', 'kid']
]) {
  const { user } = await auth.api.signUpEmail({ body: { name, email: `${key}@example.test`, password: `synthetic-${key}-password` } });
  addMembership.run(user.id, prepHousehold, role);
}
// Dashboard calendar journeys: an isolated household in a non-host time zone.
const calendarParent = await auth.api.signUpEmail({ body: { name: 'Calendar Parent', email: 'calendar-parent@example.test', password: 'synthetic-calendar-parent-password' } });
const calendarKid = await auth.api.signUpEmail({ body: { name: 'Calendar Kid', email: 'calendar-kid@example.test', password: 'synthetic-calendar-kid-password' } });
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run('synthetic-calendar-household', 'Calendar household');
db.prepare('INSERT INTO household_settings (household_id, timezone) VALUES (?, ?)').run('synthetic-calendar-household', 'Pacific/Kiritimati');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(calendarParent.user.id, 'synthetic-calendar-household', 'parent');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(calendarKid.user.id, 'synthetic-calendar-household', 'kid');
const emptyCalendarParent = await auth.api.signUpEmail({ body: { name: 'Calendar Empty Parent', email: 'calendar-empty-parent@example.test', password: 'synthetic-calendar-empty-parent-password' } });
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run('synthetic-calendar-empty-household', 'Empty calendar household');
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(emptyCalendarParent.user.id, 'synthetic-calendar-empty-household', 'parent');
const sessionKid = await auth.api.signUpEmail({ body: { name: 'Session Kid', email: 'session-kid@example.test', password: 'synthetic-session-kid-password' } });
db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(sessionKid.user.id, household.id, 'kid');
// Sign-up auto-created a session; the journey counts only the devices it signs in.
db.prepare('DELETE FROM session WHERE userId = ?').run(sessionKid.user.id);
// Grocery endpoint journeys: a valid sign-in with no active household membership.
const disabledGrocery = await auth.api.signUpEmail({ body: { name: 'Disabled Grocery Member', email: 'disabled-grocery@example.test', password: 'synthetic-disabled-grocery-password' } });
const bootstrapParent = db.prepare("SELECT id FROM user WHERE email = 'parent@example.test'").get() as { id: string };
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run('synthetic-disabled-grocery-household', 'Disabled grocery household');
db.prepare('INSERT INTO membership (user_id, household_id, role, disabled_at, disabled_by) VALUES (?, ?, ?, ?, ?)').run(disabledGrocery.user.id, 'synthetic-disabled-grocery-household', 'kid', Date.now(), bootstrapParent.id);
const disabledExpense = await auth.api.signUpEmail({ body: { name: 'Disabled Expense Parent', email: 'disabled-expense@example.test', password: 'synthetic-disabled-expense-password' } });
db.prepare('INSERT INTO membership (user_id, household_id, role, disabled_at, disabled_by) VALUES (?, ?, ?, ?, ?)').run(disabledExpense.user.id, household.id, 'parent', Date.now(), bootstrapParent.id);
const seededAt = new Date().toISOString();
db.prepare("INSERT INTO chore (id, household_id, assignee_id, title, due_date, reward_cents, status, created_at, updated_at) VALUES ('revoke-pending-chore', ?, ?, 'Revocation pending chore', '2026-11-01', 250, 'pending_verification', ?, ?)").run(household.id, revokeKid.user.id, seededAt, seededAt);
// Recurring schedule revision journeys: a dedicated household so preview, confirmation and
// stale-parent scenarios cannot disturb the weekly-board fixtures.
const scheduleParent = await auth.api.signUpEmail({ body: { name: 'Schedule Parent', email: 'schedule-parent@example.test', password: 'synthetic-schedule-parent-password' } });
const scheduleParentTwo = await auth.api.signUpEmail({ body: { name: 'Schedule Parent Two', email: 'schedule-parent-two@example.test', password: 'synthetic-schedule-parent-two-password' } });
const scheduleKid = await auth.api.signUpEmail({ body: { name: 'Schedule Kid', email: 'schedule-kid@example.test', password: 'synthetic-schedule-kid-password' } });
db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run('synthetic-schedule-household', 'Schedule household');
for (const [userId, role] of [[scheduleParent.user.id, 'parent'], [scheduleParentTwo.user.id, 'parent'], [scheduleKid.user.id, 'kid']] as const) {
  db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(userId, 'synthetic-schedule-household', role);
}
const scheduleSeries = db.prepare(`INSERT INTO recurring_series (id, household_id, creator_id, assignee_id, title, description, reward_cents, start_date, weekdays, state, created_at, updated_at)
  VALUES (?, 'synthetic-schedule-household', ?, ?, ?, ?, 175, ?, ?, ?, ?, ?)`);
scheduleSeries.run('sched-series', scheduleParent.user.id, scheduleKid.user.id, 'Schedule trash', 'Kitchen and curb', '2099-03-01', '[1,3]', 'active', seededAt, seededAt);
scheduleSeries.run('sched-recovery', scheduleParent.user.id, scheduleKid.user.id, 'Schedule recovery', 'Keep schedule description', '2099-04-01', '[1]', 'active', seededAt, seededAt);
scheduleSeries.run('sched-stale', scheduleParent.user.id, scheduleKid.user.id, 'Schedule stale base', null, '2099-05-01', '[1]', 'active', seededAt, seededAt);
scheduleSeries.run('sched-native', scheduleParent.user.id, scheduleKid.user.id, 'Schedule native', null, '2099-06-01', '[1]', 'active', seededAt, seededAt);
scheduleSeries.run('sched-hydration', scheduleParent.user.id, scheduleKid.user.id, 'Schedule hydration', 'Hydration description', '2099-07-06', '[1]', 'active', seededAt, seededAt);
scheduleSeries.run('sched-paused', scheduleParent.user.id, scheduleKid.user.id, 'Schedule paused', null, '2099-08-01', '[1]', 'paused', seededAt, seededAt);
scheduleSeries.run('sched-ended', scheduleParent.user.id, scheduleKid.user.id, 'Schedule ended', null, '2099-09-01', '[1]', 'ended', seededAt, seededAt);
const scheduleChore = db.prepare(`INSERT INTO chore (id, household_id, assignee_id, title, due_date, reward_cents, status, created_at, updated_at)
  VALUES (?, 'synthetic-schedule-household', ?, ?, ?, ?, ?, ?, ?)`);
const scheduleOccurrence = db.prepare("INSERT INTO recurring_occurrence (series_id, household_id, scheduled_date, chore_id) VALUES ('sched-series', 'synthetic-schedule-household', ?, ?)");
scheduleChore.run('sched-old-mon', scheduleKid.user.id, 'Schedule trash', '2099-03-02', 175, 'todo', seededAt, seededAt);
scheduleOccurrence.run('2099-03-02', 'sched-old-mon');
scheduleChore.run('sched-old-wed', scheduleKid.user.id, 'Schedule trash', '2099-03-04', 175, 'pending_verification', seededAt, seededAt);
scheduleOccurrence.run('2099-03-04', 'sched-old-wed');
scheduleChore.run('sched-verified', scheduleKid.user.id, 'Schedule completed', '2099-02-25', 300, 'verified', seededAt, seededAt);
db.prepare("INSERT INTO earning (id, chore_id, household_id, child_id, amount_cents, created_at) VALUES ('sched-verified-earning', 'sched-verified', 'synthetic-schedule-household', ?, 300, ?)").run(scheduleKid.user.id, seededAt);
// Reuse journeys use per-test households from the seeding service (e2e/support/households.ts).
db.close();
// Per-test isolated households for specs that must be repeatable (e2e/support/households.ts).
const seedServer = startSeedServer(config);
const mockRecipeFetch = fileURLToPath(new URL('./mock-recipe-fetch.cjs', import.meta.url));
const nodeOptions = [process.env.NODE_OPTIONS, '--require', mockRecipeFetch].filter(Boolean).join(' ');
const app = appCommand(4173, config.origin, 'main');
const child = spawn(app.command, app.args, {
  // Keep browser tests deterministic and offline: they never contact NWS, eMeals or use private coordinates.
  stdio: 'inherit', env: { ...process.env, ...app.env, DATABASE_PATH: config.dbPath, AUTH_SECRET: config.secret, AUTH_ORIGIN: config.origin, WEATHER_LATITUDE: '', WEATHER_LONGITUDE: '', E2E_RECIPE_FIXTURE: '1', NODE_OPTIONS: nodeOptions }
});
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => child.kill(signal));
child.on('exit', (code) => { seedServer.close(); rmSync(directory, { recursive: true, force: true }); process.exit(code ?? 1); });
child.on('error', () => { seedServer.close(); rmSync(directory, { recursive: true, force: true }); process.exit(1); });
