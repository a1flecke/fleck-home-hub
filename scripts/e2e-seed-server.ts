import { createServer, type IncomingMessage, type Server } from 'node:http';
import { randomUUID } from 'node:crypto';
import Database from 'better-sqlite3';
import { hashPassword } from 'better-auth/crypto';

/**
 * Browser-test-only seeding service. It is started by scripts/e2e-server.ts against the synthetic
 * fixture database and is never part of the application: nothing under src/ may import it
 * (tests/architecture/e2e-isolation.test.ts). Each call creates a brand-new household with its own
 * members and chores, so a test that uses it can run any number of times in one server without
 * colliding with itself or with another spec.
 */
export const SEED_PORT = 4175;

/** `userId` adds an existing seeded user (from an earlier call) instead of creating an account. */
type MemberInput = { name: string; role: 'parent' | 'kid'; disabled?: boolean; userId?: string };
/**
 * `createdAt` (ISO) fixes the chore's created and updated time, for lists that sort by recency; a
 * chore waiting for review is also recorded as submitted by its assignee at that time.
 * `reworkReason` is the parent's note on a chore returned for rework.
 */
type ChoreInput = { key: string; assignee: string; title: string; description?: string; dueDate: string; rewardCents?: number | null; status?: 'todo' | 'pending_verification' | 'needs_rework' | 'verified'; createdAt?: string; reworkReason?: string };
/** A recorded payment to a child; `child` and `actor` are member names in this household. */
type PayoutInput = { key: string; child: string; actor: string; amountCents: number; paidDate: string; note?: string; createdAt?: string };
/** A correction of an earlier payout, by its key. */
type ReversalInput = { payout: string; actor: string; reason: string; createdAt?: string };
/**
 * A recurring schedule (active unless `state` says otherwise); `creator` is a parent and `assignee` a child, by name. `weekdays`
 * uses 0 = Sunday. `occurrences` are keys of chores already generated from it, each on its due date.
 */
type SeriesInput = { key: string; creator: string; assignee: string; title: string; description?: string; rewardCents?: number | null; startDate: string; weekdays: number[]; state?: 'active' | 'paused' | 'ended'; occurrences?: string[] };
/**
 * `timezone` (IANA name) sets the household's time zone; the app default applies when omitted.
 * `failChildInvitations` makes creating a child invitation in this household fail at the database,
 * so a journey can exercise the "could not be created" recovery path.
 */
type HouseholdInput = { name?: string; timezone?: string; failChildInvitations?: boolean; members: MemberInput[]; chores?: ChoreInput[]; payouts?: PayoutInput[]; reversals?: ReversalInput[]; series?: SeriesInput[] };
export type SeededMember = { id: string; name: string; role: 'parent' | 'kid'; email: string; password: string; disabled: boolean };
export type SeededHousehold = { id: string; name: string; members: Record<string, SeededMember>; chores: Record<string, string>; payouts: Record<string, string>; series: Record<string, string> };

const MAX_BODY_BYTES = 64 * 1024;
const statuses = new Set(['todo', 'pending_verification', 'needs_rework', 'verified']);

async function readJson(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of request) {
    total += (chunk as Buffer).length;
    if (total > MAX_BODY_BYTES) throw new Error('Request body too large');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function validate(value: unknown): HouseholdInput {
  const input = value as HouseholdInput;
  if (!input || !Array.isArray(input.members) || !input.members.length || input.members.length > 20) throw new Error('members must list 1-20 members');
  if (input.timezone !== undefined) {
    try { new Intl.DateTimeFormat('en-US', { timeZone: input.timezone }); } catch { throw new Error('timezone must be an IANA time zone name'); }
  }
  const names = new Set<string>();
  for (const member of input.members) {
    if (!member || typeof member.name !== 'string' || !member.name.trim() || member.name.length > 60 || (member.role !== 'parent' && member.role !== 'kid') || names.has(member.name)) throw new Error('each member needs a unique name and a parent or kid role');
    if (member.userId !== undefined && (typeof member.userId !== 'string' || !member.userId)) throw new Error('userId must name an existing seeded user');
    names.add(member.name);
  }
  if (!input.members.some(member => member.role === 'parent' && !member.disabled)) throw new Error('a household needs an active parent');
  const instant = (value: unknown) => value === undefined || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));
  const date = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const role = (name: string) => input.members.find(member => member.name === name)?.role;
  for (const chore of input.chores ?? []) {
    if (!chore || typeof chore.key !== 'string' || !names.has(chore.assignee) || typeof chore.title !== 'string' || !date(chore.dueDate) || (chore.status && !statuses.has(chore.status)) || !instant(chore.createdAt) || (chore.reworkReason !== undefined && (chore.status !== 'needs_rework' || typeof chore.reworkReason !== 'string'))) throw new Error('each chore needs a key, a member assignee, a title and a date');
  }
  const payoutKeys = new Set<string>();
  for (const payout of input.payouts ?? []) {
    if (!payout || typeof payout.key !== 'string' || payoutKeys.has(payout.key) || role(payout.child) !== 'kid' || role(payout.actor) !== 'parent' || !Number.isSafeInteger(payout.amountCents) || payout.amountCents <= 0 || !date(payout.paidDate) || !instant(payout.createdAt)) throw new Error('each payout needs a unique key, a child, a parent actor, a positive amount and a date');
    payoutKeys.add(payout.key);
  }
  for (const reversal of input.reversals ?? []) {
    if (!reversal || !payoutKeys.has(reversal.payout) || role(reversal.actor) !== 'parent' || typeof reversal.reason !== 'string' || !reversal.reason.trim() || !instant(reversal.createdAt)) throw new Error('each reversal needs a seeded payout, a parent actor and a reason');
  }
  const choreKeys = new Set((input.chores ?? []).map(chore => chore.key));
  const seriesKeys = new Set<string>();
  for (const series of input.series ?? []) {
    if (!series || typeof series.key !== 'string' || seriesKeys.has(series.key) || role(series.creator) !== 'parent' || role(series.assignee) !== 'kid' || typeof series.title !== 'string' || !date(series.startDate)
      || !Array.isArray(series.weekdays) || !series.weekdays.length || series.weekdays.some(day => !Number.isInteger(day) || day < 0 || day > 6) || (series.state !== undefined && !['active', 'paused', 'ended'].includes(series.state)) || (series.occurrences ?? []).some(key => !choreKeys.has(key))) {
      throw new Error('each series needs a unique key, a parent creator, a child assignee, a title, a start date, weekdays 0-6 and seeded occurrence chores');
    }
    seriesKeys.add(series.key);
  }
  return input;
}

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'member';

export function startSeedServer(config: { dbPath: string }): Server {
  const db = new Database(config.dbPath, { fileMustExist: true });
  db.pragma('foreign_keys = ON');
  // The application server writes to the same file from another process. BEGIN IMMEDIATE takes the
  // write lock up front and waits for it; a deferred transaction that reads and then writes (as
  // Better Auth's sign-up does) gets SQLITE_BUSY at once when it cannot upgrade its lock.
  db.pragma('busy_timeout = 10000');

  async function seed(input: HouseholdInput): Promise<SeededHousehold> {
    const householdId = randomUUID();
    const tag = householdId.slice(0, 8);
    const name = input.name?.trim() || `Fresh household ${tag}`;
    const members: Record<string, SeededMember> = {};
    // Hash first (async), then write every row in one immediate transaction. The rows match what
    // Better Auth 1.7 writes for email sign-up on SQLite: a user, and a credential account whose
    // accountId is the user id, with ISO dates and 0/1 booleans. The app verifies the default hash.
    const accounts: { member: SeededMember; hash: string }[] = [];
    // An existing user joins this household too: that is how a test builds a person who belongs to
    // several households. Only a membership is written; the caller keeps their credentials.
    for (const member of input.members.filter(member => member.userId)) {
      if (!db.prepare('SELECT 1 FROM "user" WHERE id = ?').get(member.userId)) throw new Error(`No seeded user ${member.userId}`);
      members[member.name] = { id: member.userId!, name: member.name, role: member.role, email: '', password: '', disabled: !!member.disabled };
    }
    for (const member of input.members.filter(member => !member.userId)) {
      const email = `fresh-${slug(member.name)}-${randomUUID()}@example.test`;
      const password = `synthetic-fresh-${randomUUID()}`;
      const seeded = { id: randomUUID(), name: member.name, role: member.role, email, password, disabled: !!member.disabled };
      members[member.name] = seeded;
      accounts.push({ member: seeded, hash: await hashPassword(password) });
    }
    const chores: Record<string, string> = {};
    const payouts: Record<string, string> = {};
    const series: Record<string, string> = {};
    db.transaction(() => {
      const now = new Date().toISOString();
      for (const { member, hash } of accounts) {
        db.prepare('INSERT INTO "user" (id, name, email, emailVerified, image, createdAt, updatedAt) VALUES (?, ?, ?, 0, NULL, ?, ?)').run(member.id, member.name, member.email, now, now);
        db.prepare('INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt) VALUES (?, ?, \'credential\', ?, ?, ?, ?)').run(randomUUID(), member.id, member.id, hash, now, now);
      }
      db.prepare('INSERT INTO household (id, name) VALUES (?, ?)').run(householdId, name);
      // The household id is a UUID generated here, so it is safe to place in the trigger's SQL.
      if (input.failChildInvitations) db.exec(`CREATE TRIGGER reject_child_invite_${householdId.replace(/-/g, '_')} BEFORE INSERT ON household_invitation WHEN NEW.household_id = '${householdId}' AND NEW.role = 'kid' BEGIN SELECT RAISE(ABORT, 'synthetic invitation failure'); END`);
      if (input.timezone) db.prepare('INSERT INTO household_settings (household_id, timezone) VALUES (?, ?)').run(householdId, input.timezone);
      const activeParent = Object.values(members).find(member => member.role === 'parent' && !member.disabled)!;
      for (const member of Object.values(members)) {
        if (member.disabled) db.prepare('INSERT INTO membership (user_id, household_id, role, disabled_at, disabled_by) VALUES (?, ?, ?, ?, ?)').run(member.id, householdId, member.role, Date.now(), activeParent.id);
        else db.prepare('INSERT INTO membership (user_id, household_id, role) VALUES (?, ?, ?)').run(member.id, householdId, member.role);
      }
      for (const chore of input.chores ?? []) {
        const id = `fresh-chore-${randomUUID()}`;
        const status = chore.status ?? 'todo';
        const reward = chore.rewardCents ?? null;
        const at = chore.createdAt ?? now;
        db.prepare('INSERT INTO chore (id, household_id, assignee_id, title, description, due_date, reward_cents, status, rework_reason, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, householdId, members[chore.assignee].id, chore.title, chore.description ?? null, chore.dueDate, reward, status, chore.reworkReason ?? null, at, at);
        // The review queue orders by when work was submitted, which the app records as a transition.
        if (status === 'pending_verification') db.prepare("INSERT INTO chore_transition (chore_id, actor_id, from_status, to_status, created_at) VALUES (?, ?, 'todo', 'pending_verification', ?)").run(id, members[chore.assignee].id, at);
        if (status === 'verified' && reward) db.prepare('INSERT INTO earning (id, chore_id, household_id, child_id, amount_cents, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(randomUUID(), id, householdId, members[chore.assignee].id, reward, at);
        chores[chore.key] = id;
      }
      for (const payout of input.payouts ?? []) {
        const id = `fresh-payout-${randomUUID()}`;
        db.prepare('INSERT INTO payout (id, household_id, child_id, actor_id, amount_cents, paid_date, note, request_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, householdId, members[payout.child].id, members[payout.actor].id, payout.amountCents, payout.paidDate, payout.note ?? null, randomUUID(), payout.createdAt ?? now);
        payouts[payout.key] = id;
      }
      for (const reversal of input.reversals ?? []) {
        db.prepare('INSERT INTO payout_reversal (id, payout_id, actor_id, reason, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(randomUUID(), payouts[reversal.payout], members[reversal.actor].id, reversal.reason, reversal.createdAt ?? now);
      }
      for (const schedule of input.series ?? []) {
        const id = `fresh-series-${randomUUID()}`;
        db.prepare("INSERT INTO recurring_series (id, household_id, creator_id, assignee_id, title, description, reward_cents, start_date, weekdays, state, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .run(id, householdId, members[schedule.creator].id, members[schedule.assignee].id, schedule.title, schedule.description ?? null, schedule.rewardCents ?? null, schedule.startDate, JSON.stringify([...schedule.weekdays].sort()), schedule.state ?? 'active', now, now);
        for (const key of schedule.occurrences ?? []) {
          const chore = input.chores!.find(candidate => candidate.key === key)!;
          db.prepare('INSERT INTO recurring_occurrence (series_id, household_id, scheduled_date, chore_id) VALUES (?, ?, ?, ?)').run(id, householdId, chore.dueDate, chores[key]);
        }
        series[schedule.key] = id;
      }
    }).immediate();
    return { id: householdId, name, members, chores, payouts, series };
  }

  const server = createServer((request, response) => {
    const reply = (status: number, body: unknown) => { response.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); response.end(JSON.stringify(body)); };
    if (request.method !== 'POST' || request.url !== '/households') return reply(404, { error: 'Not found' });
    readJson(request).then(validate).then(seed).then(household => reply(201, household), (cause: unknown) => reply(400, { error: cause instanceof Error ? cause.message : 'Invalid request' }));
  });
  server.listen(SEED_PORT, '127.0.0.1');
  server.on('close', () => db.close());
  return server;
}
