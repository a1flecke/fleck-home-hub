<script lang="ts">
  import { resolve } from '$app/paths';
  import Card from '../../lib/ui/Card.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import Disclosure from '../calendar/Disclosure.svelte';
  import type { PageData } from './$types';

  type FormResult = {
    ok?: boolean;
    message?: string;
    paydayError?: { anchor: string; cadence: string };
    timezoneError?: string;
    passwordError?: boolean;
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let householdQuery = $derived(`household=${encodeURIComponent(data.householdId)}`);
  let paydayAnchor = $derived(form?.paydayError?.anchor ?? data.payday?.anchor ?? data.today);
  let paydayCadence = $derived(form?.paydayError ? form.paydayError.cadence : String(data.payday?.cadence ?? 7));
  let householdTimezone = $derived(form?.timezoneError ?? data.timezone);
</script>

<svelte:head><title>Settings · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-3xl px-5 py-8 text-stone-900">
  <PageHeader
    title="Settings"
    description={data.role === 'parent' ? `Manage ${data.householdName}, devices, and household preferences.` : 'Manage your signed-in devices and account.'}
  />

  {#if form?.message}
    <Notice tone={form.ok ? 'status' : 'alert'} class="mt-5">{form.message}</Notice>
  {/if}

  {#if data.role === 'parent'}
    <Card ariaLabelledby="people-heading" class="mt-6">
      <h2 id="people-heading" class="text-xl font-bold">People &amp; access</h2>
      <ul class="mt-3 divide-y divide-stone-200">
        <li class="py-3">
          <a href={resolve(`/settings/household?${householdQuery}`)} class="font-semibold text-teal-800 underline">Household access</a>
          <p class="mt-1 text-sm text-stone-700">See household members, invite another parent or child, or disable access.</p>
        </li>
        <li class="py-3">
          <a href={resolve(`/settings/children?${householdQuery}`)} class="font-semibold text-teal-800 underline">Child profiles</a>
          <p class="mt-1 text-sm text-stone-700">Add or rename children and manage child sign-in credentials without email addresses.</p>
        </li>
      </ul>
    </Card>

    <Card ariaLabelledby="displays-heading" class="mt-6">
      <h2 id="displays-heading" class="text-xl font-bold">Family display</h2>
      <ul class="mt-3 divide-y divide-stone-200">
        <li class="py-3">
          <a href={resolve(`/settings/displays?${householdQuery}`)} class="font-semibold text-teal-800 underline">Household displays</a>
          <p class="mt-1 text-sm text-stone-700">Pair a kitchen screen or tablet and revoke display credentials.</p>
        </li>
        <li class="py-3">
          <a href={resolve(`/display/settings?${householdQuery}`)} class="font-semibold text-teal-800 underline">Choose what to share</a>
          <p class="mt-1 text-sm text-stone-700">Pick which events and chores appear on paired displays.</p>
        </li>
        <li class="py-3">
          <a href={resolve('/calendar/feeds')} class="font-semibold text-teal-800 underline">Calendar feeds &amp; sync</a>
          <p class="mt-1 text-sm text-stone-700">Create revocable iCal subscription links and sync external .ics calendars.</p>
        </li>
      </ul>
    </Card>

    <section aria-labelledby="preferences-heading" class="mt-6">
      <h2 id="preferences-heading" class="text-xl font-bold">Household preferences</h2>

      <Disclosure class="mt-4 rounded-2xl bg-white p-5 shadow-sm" expanded={form?.timezoneError !== undefined}>
        <summary class="cursor-pointer font-bold">Household time zone</summary>
        <p class="mt-2 text-sm text-stone-700">Current time zone: <strong>{data.timezone}</strong></p>
        <form method="POST" action="?/timezone" class="mt-3 flex flex-wrap items-end gap-3">
          <label>Time zone (for example, America/Chicago)
            <input name="timezone" defaultValue={householdTimezone} required class="mt-1 block rounded-lg border p-3" />
          </label>
          <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Save time zone</button>
        </form>
      </Disclosure>

      <Disclosure class="mt-4 rounded-2xl bg-white p-5 shadow-sm" expanded={!!form?.paydayError}>
        <summary class="cursor-pointer font-bold">Payday schedule</summary>
        <p class="mt-2 text-sm text-stone-700">A reminder only; no money is transferred automatically.{data.payday ? ` Next payday: ${data.payday.next}.` : ''}</p>
        <form method="POST" action="?/payday" class="mt-3 grid gap-3">
          <label>First payday
            <input name="anchor" type="date" defaultValue={paydayAnchor} required class="mt-1 block w-full rounded-lg border p-3" />
          </label>
          <label>Frequency
            <select name="cadence" class="mt-1 block w-full rounded-lg border p-3">
              <option value="7" selected={paydayCadence !== '14'}>Weekly</option>
              <option value="14" selected={paydayCadence === '14'}>Every two weeks</option>
            </select>
          </label>
          <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Save payday</button>
        </form>
      </Disclosure>
    </section>
  {/if}

  <section aria-labelledby="account-heading" class="mt-6 rounded-2xl bg-white p-5 shadow-sm">
    <h2 id="account-heading" class="text-xl font-bold">Account &amp; security</h2>
    <p class="mt-3">
      <a href={resolve('/notifications')} class="font-semibold text-teal-800 underline">Reminders &amp; notification preferences</a>
    </p>
    <p class="mt-1 text-sm text-stone-700">Choose which reminders appear for pending reviews, bills, payday, and today’s events.</p>
    <p class="mt-4">
      <a href={resolve('/settings/sessions')} class="font-semibold text-teal-800 underline">Signed-in devices</a>
    </p>
    <p class="mt-1 text-sm text-stone-700">Review active sessions for your account and sign out other devices.</p>
    {#if data.role === 'parent'}
      <Disclosure class="mt-5 rounded-xl border border-stone-200 p-4" expanded={Boolean(form?.passwordError)}>
        <summary class="cursor-pointer font-bold">Change password</summary>
        <form method="POST" action="?/changePassword" class="mt-3 grid gap-3">
          <label>Current password
            <input name="currentPassword" type="password" autocomplete="current-password" required class="mt-1 block w-full rounded-lg border p-3" />
          </label>
          <label>New password (at least 8 characters)
            <input name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required class="mt-1 block w-full rounded-lg border p-3" />
          </label>
          <label>Confirm new password
            <input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required class="mt-1 block w-full rounded-lg border p-3" />
          </label>
          <label class="flex items-center gap-3">
            <input name="revokeOtherSessions" type="checkbox" class="h-5 w-5" />
            Sign out other devices after updating password
          </label>
          <div>
            <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Update password</button>
          </div>
        </form>
        <p class="mt-3 text-xs text-stone-600">If a parent forgets their password, another parent can invite a replacement account from Household access, or the household host administrator can restore access on the host machine.</p>
      </Disclosure>
    {/if}
    <form method="POST" action={resolve('/sign-out')} class="mt-5">
      <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Sign out</button>
    </form>
  </section>
</main>
