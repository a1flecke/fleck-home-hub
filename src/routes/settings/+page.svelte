<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatMediumDate } from '../../lib/dates/format';
  import Card from '../../lib/ui/Card.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../lib/ui/styles';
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

<main class="hub-page max-w-3xl text-stone-900">
  <PageHeader
    title="Settings"
    description={data.role === 'parent'
      ? `Manage ${data.householdName}, devices, and household preferences.`
      : 'Manage your signed-in devices and account.'}
  />

  {#if form?.message}
    <Notice tone={form.ok ? 'status' : 'alert'} class="mt-5">{form.message}</Notice>
  {/if}

  {#if data.role === 'parent'}
    <Card ariaLabelledby="people-heading" padding="none" class="mt-6 overflow-hidden">
      <div class="border-b border-stone-200/80 px-5 py-3.5 sm:px-6">
        <h2 id="people-heading" class="text-sm font-bold tracking-wider text-stone-600 uppercase">People &amp; access</h2>
      </div>
      <ul class="divide-y divide-stone-200/80">
        <li class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 sm:px-6">
          <div class="flex min-w-0 items-start gap-3.5">
            <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <Icon name="users" class="h-4 w-4 shrink-0" />
            </span>
            <div class="min-w-0">
              <a
                href={resolve(`/settings/household?${householdQuery}`)}
                class="font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950 hover:decoration-teal-800"
              >Household access</a>
              <p class="mt-0.5 text-sm text-stone-600">See household members, invite another parent or child, or disable access.</p>
            </div>
          </div>
          <Icon name="chevron-right" class="h-4 w-4 shrink-0 text-stone-400" />
        </li>
        <li class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 sm:px-6">
          <div class="flex min-w-0 items-start gap-3.5">
            <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-900">
              <Icon name="sparkles" class="h-4 w-4 shrink-0" />
            </span>
            <div class="min-w-0">
              <a
                href={resolve(`/settings/children?${householdQuery}`)}
                class="font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950 hover:decoration-teal-800"
              >Child profiles</a>
              <p class="mt-0.5 text-sm text-stone-600">Add or rename children and manage child sign-in credentials without email addresses.</p>
            </div>
          </div>
          <Icon name="chevron-right" class="h-4 w-4 shrink-0 text-stone-400" />
        </li>
      </ul>
    </Card>

    <Card ariaLabelledby="displays-heading" padding="none" class="mt-6 overflow-hidden">
      <div class="border-b border-stone-200/80 px-5 py-3.5 sm:px-6">
        <h2 id="displays-heading" class="text-sm font-bold tracking-wider text-stone-600 uppercase">Family display</h2>
      </div>
      <ul class="divide-y divide-stone-200/80">
        <li class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 sm:px-6">
          <div class="flex min-w-0 items-start gap-3.5">
            <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <Icon name="tv" class="h-4 w-4 shrink-0" />
            </span>
            <div class="min-w-0">
              <a
                href={resolve(`/settings/displays?${householdQuery}`)}
                class="font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950 hover:decoration-teal-800"
              >Household displays</a>
              <p class="mt-0.5 text-sm text-stone-600">Pair a kitchen screen or tablet and revoke display credentials.</p>
            </div>
          </div>
          <Icon name="chevron-right" class="h-4 w-4 shrink-0 text-stone-400" />
        </li>
        <li class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 sm:px-6">
          <div class="flex min-w-0 items-start gap-3.5">
            <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <Icon name="share" class="h-4 w-4 shrink-0" />
            </span>
            <div class="min-w-0">
              <a
                href={resolve(`/display/settings?${householdQuery}`)}
                class="font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950 hover:decoration-teal-800"
              >Choose what to share</a>
              <p class="mt-0.5 text-sm text-stone-600">Pick which events and chores appear on paired displays.</p>
            </div>
          </div>
          <Icon name="chevron-right" class="h-4 w-4 shrink-0 text-stone-400" />
        </li>
        <li class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 sm:px-6">
          <div class="flex min-w-0 items-start gap-3.5">
            <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
              <Icon name="calendar" class="h-4 w-4 shrink-0" />
            </span>
            <div class="min-w-0">
              <a
                href={resolve('/calendar/feeds')}
                class="font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950 hover:decoration-teal-800"
              >Calendar feeds &amp; sync</a>
              <p class="mt-0.5 text-sm text-stone-600">Create revocable iCal subscription links and sync external .ics calendars.</p>
            </div>
          </div>
          <Icon name="chevron-right" class="h-4 w-4 shrink-0 text-stone-400" />
        </li>
      </ul>
    </Card>

    <section aria-labelledby="preferences-heading" class="mt-6 space-y-3">
      <h2 id="preferences-heading" class="px-1 text-sm font-bold tracking-wider text-stone-600 uppercase">Household preferences</h2>

      <Disclosure class={`hub-disclosure ${cardClasses('default', 'compact')}`} expanded={form?.timezoneError !== undefined}>
        <summary class="font-semibold text-stone-950">Household time zone</summary>
        <p class="mt-2 text-sm text-stone-600">Current time zone: <strong class="text-stone-900">{data.timezone}</strong></p>
        <form method="POST" action="?/timezone" class="mt-4 flex flex-wrap items-end gap-3">
          <label class="grid min-w-[240px] flex-1 gap-1.5 text-sm">
            <span>Time zone (for example, America/Chicago)</span>
            <input name="timezone" defaultValue={householdTimezone} required class={inputClasses()} />
          </label>
          <button class={buttonClasses('primary', 'md')}>Save time zone</button>
        </form>
      </Disclosure>

      <Disclosure class={`hub-disclosure ${cardClasses('default', 'compact')}`} expanded={!!form?.paydayError}>
        <summary class="font-semibold text-stone-950">Payday schedule</summary>
        <p class="mt-2 text-sm text-stone-600">
          A reminder only; no money is transferred automatically.{data.payday
            ? ` Next payday: ${formatMediumDate(data.payday.next)}.`
            : ''}
        </p>
        <form method="POST" action="?/payday" class="mt-4 grid gap-4 sm:grid-cols-2">
          <label class="grid gap-1.5 text-sm">
            <span>First payday</span>
            <input name="anchor" type="date" defaultValue={paydayAnchor} required class={inputClasses()} />
          </label>
          <label class="grid gap-1.5 text-sm">
            <span>Frequency</span>
            <select name="cadence" class={inputClasses()}>
              <option value="7" selected={paydayCadence !== '14'}>Weekly</option>
              <option value="14" selected={paydayCadence === '14'}>Every two weeks</option>
            </select>
          </label>
          <div class="sm:col-span-2">
            <button class={buttonClasses('primary', 'md')}>Save payday</button>
          </div>
        </form>
      </Disclosure>
    </section>
  {/if}

  <Card ariaLabelledby="account-heading" padding="none" class="mt-6 overflow-hidden">
    <div class="border-b border-stone-200/80 px-5 py-3.5 sm:px-6">
      <h2 id="account-heading" class="text-sm font-bold tracking-wider text-stone-600 uppercase">Account &amp; security</h2>
    </div>
    <ul class="divide-y divide-stone-200/80">
      <li class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 sm:px-6">
        <div class="flex min-w-0 items-start gap-3.5">
          <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
            <Icon name="bell" class="h-4 w-4 shrink-0" />
          </span>
          <div class="min-w-0">
            <a
              href={resolve('/notifications')}
              class="font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950 hover:decoration-teal-800"
            >Reminders &amp; notification preferences</a>
            <p class="mt-0.5 text-sm text-stone-600">Choose which reminders appear for pending reviews, bills, payday, and today’s events.</p>
          </div>
        </div>
        <Icon name="chevron-right" class="h-4 w-4 shrink-0 text-stone-400" />
      </li>
      <li class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-stone-50/70 sm:px-6">
        <div class="flex min-w-0 items-start gap-3.5">
          <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
            <Icon name="lock" class="h-4 w-4 shrink-0" />
          </span>
          <div class="min-w-0">
            <a
              href={resolve('/settings/sessions')}
              class="font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950 hover:decoration-teal-800"
            >Signed-in devices</a>
            <p class="mt-0.5 text-sm text-stone-600">Review active sessions for your account and sign out other devices.</p>
          </div>
        </div>
        <Icon name="chevron-right" class="h-4 w-4 shrink-0 text-stone-400" />
      </li>
    </ul>

    {#if data.role === 'parent'}
      <div class="border-t border-stone-200/80 px-5 py-4 sm:px-6">
        <Disclosure class="hub-disclosure" expanded={Boolean(form?.passwordError)}>
          <summary class="font-semibold text-stone-950">Change password</summary>
          <form method="POST" action="?/changePassword" class="mt-4 grid gap-4">
            <label class="grid gap-1.5 text-sm">
              <span>Current password</span>
              <input name="currentPassword" type="password" autocomplete="current-password" required class={inputClasses()} />
            </label>
            <div class="grid gap-4 sm:grid-cols-2">
              <label class="grid gap-1.5 text-sm">
                <span>New password (at least 8 characters)</span>
                <input name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required class={inputClasses()} />
              </label>
              <label class="grid gap-1.5 text-sm">
                <span>Confirm new password</span>
                <input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required class={inputClasses()} />
              </label>
            </div>
            <label class="flex items-center gap-3 text-sm text-stone-700">
              <input name="revokeOtherSessions" type="checkbox" class="h-5 w-5 rounded border-stone-300" />
              Sign out other devices after updating password
            </label>
            <div>
              <button class={buttonClasses('primary', 'md')}>Update password</button>
            </div>
          </form>
          <p class="mt-3 text-xs leading-relaxed text-stone-500">
            If a parent forgets their password, another parent can invite a replacement account from Household access, or the household host administrator can restore access on the host machine.
          </p>
        </Disclosure>
      </div>
    {/if}

    <div class="border-t border-stone-200/80 bg-stone-50/50 px-5 py-4 sm:px-6">
      <form method="POST" action={resolve('/sign-out')}>
        <button class={buttonClasses('ghost', 'md')}>
          <Icon name="log-out" class="h-4 w-4 shrink-0" />
          Sign out
        </button>
      </form>
    </div>
  </Card>
</main>
