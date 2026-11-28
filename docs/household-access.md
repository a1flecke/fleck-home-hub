# Household access and revocation

Household access requires both authentication and an active membership:

- **Authentication** is a Better Auth session. It is global to the account and carries no household.
- **Household membership** is a row in `membership`. A valid session authorizes nothing by itself; every household read and write checks membership on the server.

## Add your family

A parent can invite another parent during setup or under **Household access**. Share the recipient link privately. Setup shows the invite status, and replacing a pending link revokes the older one. The recipient chooses their own sign-in details.

Use **Manage child profiles and sign-in** to add children without email addresses, correct names, or set a username and password later. Share those details privately and direct the child to **Child sign-in**. A parent can set a new password if the child loses access. This ends their existing sessions while preserving their profile, assigned chores, and earnings. Children who already sign in with an email address continue using the same account.

## Disabled membership (PR B1)

A parent can disable one member of one household. The row stays, with `disabled_at` and `disabled_by`; the global user, the person's other households, chores, earnings, payouts, transitions and audit actors are untouched. `chore`, `earning` and `payout` foreign-key to `membership`, which is why a member is never deleted.

- **One authorization source.** The `active_membership` view (`disabled_at IS NULL`) is what every service, route and the invitation worker read. Only the household access service and its disable worker read or update `membership` directly, pinned by `tests/architecture/membership-access.test.ts` (with a negative fixture). A new reader that forgets the filter fails that test.
- **Policy.** A parent may disable another member of the same household, never themselves. The actor is re-checked as an active parent inside an immediate (writer-locked) transaction, so two parents disabling each other serialize and the second is refused. Two triggers repeat the invariants in the database: a household cannot lose its last active parent, and a member cannot be disabled by themselves or by nobody.
- **Bounded worker concurrency.** At most two disable workers, two invitation-redemption workers and two onboarding-provisioning workers run at once. A request over the limit waits its turn rather than failing, so parents acting at the same moment, in any household, are served in order. It gets a "please try again" error only after waiting 10 seconds, or when 20 are already queued.
- **Concurrent household writes.** Membership and assignment checks for mutations run under the same SQLite writer lock as the write. If disable commits first, the former member cannot write with an earlier authorization check.
- **Idempotent.** Repeating a disable succeeds with "already disabled" and never rewrites the original actor or time.
- **No re-enable, no role change.** The application has no path to re-enable, and an invitation never links or revives an existing account. Restoring access needs an operator with database access. This is deliberate for the first version; a re-enable flow would need its own review.
- **Invitations.** Disabling a member revokes the links they issued in the same transaction. Redemption also requires the issuer to be an active parent, so a link cannot be redeemed even if the revocation were bypassed.
- **Multiple households.** Disabling affects one household. A person with another active membership keeps it and their sessions; `primaryActiveMembership` then resolves to that household (existing behavior picks the lowest household id).
- **History.** Ledger and chore rows are not modified. A disabled child's pending chores stay visible to parents by record; they cannot be assigned new work, and a payout to a disabled child is refused in this version (balance stays recorded). A recurring series with a disabled creator or assignee stops generating new occurrences. Its history and other series remain available.

## Threat model

| Scenario | Outcome |
|---|---|
| Stolen authenticated session | Disabling membership closes that household immediately. If the account has no other active membership, the transaction also revokes its existing sessions. |
| Parent revokes a child | Subsequent requests cannot read or change the disabled household. An existing session survives only if another active membership remains. |
| Parent revokes another parent | Same; the former parent cannot invite, approve, pay out or open settings. |
| Last parent | Refused in the service and by a database trigger. |
| Concurrent removal by two parents | Writer-locked transaction re-checks the actor; exactly one succeeds. |
| Invitations from a disabled issuer | Revoked on disable; redemption rejects a disabled issuer. |
| Disabled user accepting an invitation | A new invitation cannot link the existing account (duplicate email fails and rolls back). |
| Cross-household access | Membership is checked per household id; other households are unaffected. |
| Session revocation across households | The worker checks for other active memberships before ending global sessions. |
| Historical chores and money | Unchanged; asserted by comparing chore, earning, payout and calendar records before and after. |

## Known limits

- Authorization is checked per request against the database; there is no cache to invalidate.
- Pre-existing: routes with several households pick the first by id rather than a user-selected one.
- Browser tests were run against the dev server; real-device and tailnet behavior remain unverified.

## Session management (PR B2)

`/settings/sessions` (linked from the home page, any signed-in role) wraps the pinned Better Auth 1.7.14 session API: `listSessions`, `revokeSession` and `revokeOtherSessions`. No custom cookies or Better Auth internals are involved.

- **Scope is the caller's own account.** Sessions are global to an account and carry no household. The session settings page gives a parent no authority over another person's sessions, and ending a session never changes membership. Both directions are tested: membership denial leaves the session valid, and signing a device out leaves membership untouched.
- **Cross-household effect is stated on the page.** Signing a device out ends it for every household the account belongs to.
- **No raw tokens.** The page and responses carry only the session row id; the server maps an id to a token inside `src/lib/server/sessions.ts` and only for sessions that `listSessions` returned for the caller. An unknown, foreign or already-ended id changes nothing.
- **Actions.** End one other session, or end all other sessions (the current one stays). Each is a native POST behind a confirmation disclosure, with the origin check used elsewhere.
- **Freshness.** Better Auth lists sessions only for a recently created session (its freshness window, one day by default). An older session sees a "sign in again" screen instead of a list; this is framework behavior, not custom code.

### Limits

- Disabling the final active membership revokes the account's existing sessions. A disabled account with no remaining active household cannot sign back in through `/api/auth/sign-in/email` or call Better Auth account-mutation endpoints (such as profile or password updates), preventing edits to names joined into household history. Managed-child sign-in also requires an active child membership. Accounts with other active memberships keep their sessions.
- The disable worker uses Better Auth 1.7.14's typed plugin context to revoke sessions on its SQLite connection. Membership, invitations, displays and session deletion commit together or roll back together. Revalidate this framework contract when upgrading Better Auth. No admin plugin or HTTP revocation endpoint is enabled.
- There is no "sign out everywhere including this device" action; use sign out after ending the others. The parent-managed child password reset ends all sessions for that managed child account.
- Device labels come from the User-Agent header and are only a hint. IP addresses are not shown because forwarded headers are not trusted.

### Displays and disabling

Disabling a parent also revokes the pairing codes they created and every display they paired, in the same transaction; other parents' displays are unaffected. A display is not a member and has no role. See [display](display.md) and [ADR 0004](adr/0004-restricted-display-sessions.md).

Parent settings pages (household, displays, children, onboarding and the shared-display settings) all default to the same household when no `?household=` is given: the first household where the signed-in user is an active parent, ordered by name and then id. A kid membership in another household never becomes, or blocks, that default. An explicit `?household=` must name a household where the user is an active parent; anything else is refused with 403.
