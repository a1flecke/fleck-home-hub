<script lang="ts">
  import { resolve } from '$app/paths';
  import Card from '../../lib/ui/Card.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import Disclosure from '../calendar/Disclosure.svelte';
  import type { NotificationSeverity } from '../../lib/notifications/domain';
  import type { PageData } from './$types';

  type FormResult = { message?: string };

  const notices: Record<string, string> = {
    dismissed: 'Reminder dismissed.',
    restored: 'Dismissed reminders restored.',
    'preferences-saved': 'Reminder preferences saved.'
  };

  const severityStyles: Record<NotificationSeverity, string> = {
    urgent: 'border-l-4 border-l-rose-600',
    soon: 'border-l-4 border-l-amber-500',
    info: 'border-l-4 border-l-teal-600'
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
</script>

<svelte:head><title>Reminders · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-3xl px-5 py-8 text-stone-900">
  <PageHeader
    title="Reminders"
    description={data.role === 'parent' ? 'Pending chore reviews, upcoming bills, payday reminders, and today’s events.' : 'Today’s household calendar reminders.'}
  />

  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {:else if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status" class="mt-5">{notices[data.notice]}</Notice>
  {/if}

  <section aria-label="Active reminders" class="mt-6 grid gap-3">
    {#each data.items as item (item.key)}
      <article class={`rounded-2xl bg-white p-5 shadow-sm ${severityStyles[item.severity]}`}>
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-bold">{item.title}</h2>
            <p class="mt-1 text-sm text-stone-700">{item.detail}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <a href={resolve(item.href)} class="rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white">{item.actionLabel}</a>
            {#if item.dismissible}
              <form method="POST" action="?/dismiss">
                <input type="hidden" name="key" value={item.key} />
                <button class="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50">Dismiss</button>
              </form>
            {/if}
          </div>
        </div>
      </article>
    {:else}
      <Card>
        <p class="font-semibold text-teal-900">You’re all caught up!</p>
        <p class="mt-1 text-sm text-stone-700">There are no active reminders right now.</p>
      </Card>
    {/each}
  </section>

  {#if data.dismissedCount > 0}
    <form method="POST" action="?/restore" class="mt-4">
      <button class="text-sm font-semibold text-teal-800 underline">Restore {data.dismissedCount} dismissed {data.dismissedCount === 1 ? 'reminder' : 'reminders'}</button>
    </form>
  {/if}

  <Disclosure class="mt-6 rounded-2xl bg-white p-5 shadow-sm">
    <summary class="cursor-pointer text-lg font-bold">Reminder preferences</summary>
    <form method="POST" action="?/preferences" class="mt-4 grid gap-3">
      {#if data.role === 'parent'}
        <label class="flex items-center gap-3">
          <input type="checkbox" name="choreReviews" defaultChecked={data.preferences.choreReviews} class="h-5 w-5" />
          Chore submissions awaiting review
        </label>
        <label class="flex items-center gap-3">
          <input type="checkbox" name="billsDue" defaultChecked={data.preferences.billsDue} class="h-5 w-5" />
          Upcoming and overdue bills
        </label>
        <label class="max-w-xs">
          Remind me this many days before a bill is due (0–30)
          <input type="number" name="billsLeadDays" min="0" max="30" required defaultValue={data.preferences.billsLeadDays} class="mt-1 block w-full rounded-lg border p-3" />
        </label>
        <label class="flex items-center gap-3">
          <input type="checkbox" name="payday" defaultChecked={data.preferences.payday} class="h-5 w-5" />
          Payday reminders (day before and day of)
        </label>
      {/if}
      <label class="flex items-center gap-3">
        <input type="checkbox" name="eventsToday" defaultChecked={data.preferences.eventsToday} class="h-5 w-5" />
        Today’s calendar events
      </label>
      <div>
        <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Save preferences</button>
      </div>
    </form>
  </Disclosure>
</main>
