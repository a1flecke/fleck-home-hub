import { expect, type BrowserContext, type Page } from '@playwright/test';
import type { SeededHousehold, SeededMember } from '../../scripts/e2e-seed-server';

export type { SeededHousehold, SeededMember };

const origin = 'http://127.0.0.1:4173';
const seedOrigin = 'http://127.0.0.1:4175';

type FreshHouseholdInput = {
  name?: string;
  /** IANA time zone for the household (default: the app default, America/Chicago). */
  timezone?: string;
  /** Creating a child invitation in this household fails, to exercise the recovery path. */
  failChildInvitations?: boolean;
  /** `existing` adds a member from an earlier freshHousehold() call, for a person in several households. */
  members: { name: string; role: 'parent' | 'kid'; disabled?: boolean; existing?: SeededMember }[];
  /** `createdAt` (ISO) fixes a chore's created and updated time (and submission time, when waiting for review). */
  chores?: { key: string; assignee: string; title: string; description?: string; dueDate: string; rewardCents?: number | null; status?: 'todo' | 'pending_verification' | 'needs_rework' | 'verified'; createdAt?: string; reworkReason?: string }[];
  /** Payments recorded to a child: `child` and `actor` are member names. Ids come back in `payouts`. */
  payouts?: { key: string; child: string; actor: string; amountCents: number; paidDate: string; note?: string; createdAt?: string }[];
  /** Corrections of earlier payouts, by payout key. */
  reversals?: { payout: string; actor: string; reason: string; createdAt?: string }[];
  /** Recurring schedules (weekdays 0 = Sunday; active by default); `occurrences` name chores generated from one. */
  series?: { key: string; creator: string; assignee: string; title: string; description?: string; rewardCents?: number | null; startDate: string; weekdays: number[]; state?: 'active' | 'paused' | 'ended'; occurrences?: string[] }[];
};

/**
 * Creates a brand-new household with its own members and chores through the browser-test seeding
 * service (scripts/e2e-seed-server.ts). Emails, passwords and chore ids are generated per call, so a
 * test built on it never shares records, balances or one-time actions with another test or with a
 * repetition of itself. Member names only need to be unique within the household.
 */
export async function freshHousehold(input: FreshHouseholdInput): Promise<SeededHousehold> {
  const members = input.members.map(({ existing, ...member }) => existing ? { ...member, userId: existing.id } : member);
  const response = await fetch(`${seedOrigin}/households`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...input, members }) });
  const body = await response.json() as SeededHousehold | { error: string };
  if (response.status !== 201 || 'error' in body) throw new Error(`Seeding a fresh household failed (${response.status}): ${'error' in body ? body.error : ''}`);
  // The service never learns an existing member's password: keep the credentials from their first household.
  for (const member of input.members) if (member.existing) body.members[member.name] = { ...member.existing, role: member.role, disabled: !!member.disabled };
  return body;
}

/** Signs a browser context in as `member` through the real sign-in API and checks the result. */
export async function signInAs(target: BrowserContext | Page, member: SeededMember): Promise<void> {
  const response = await target.request.post(`${origin}/api/auth/sign-in/email`, { headers: { origin }, data: { email: member.email, password: member.password } });
  expect(response.status(), `sign in ${member.name}`).toBe(member.disabled ? 401 : 200);
}
