<script lang="ts">
  import { resolve } from '$app/paths';
  import Badge from '../../lib/ui/Badge.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import { buttonClasses, inputClasses, type BadgeTone } from '../../lib/ui/styles';
  import { formatMediumDate } from '../../lib/dates/format';
  import Disclosure from '../calendar/Disclosure.svelte';
  import type { NotificationKind, NotificationSeverity } from '../../lib/notifications/domain';
  import type { PageData } from './$types';

  type FormResult = { message?: string };

  const notices: Record<string, string> = {
    dismissed: 'Reminder dismissed.',
    restored: 'Dismissed reminders restored.',
    'preferences-saved': 'Reminder preferences saved.'
  };

  const severityCardClasses: Record<NotificationSeverity, string> = {
    urgent: 'border-l-4 border-l-rose-600 bg-rose-50/25',
    soon: 'border-l-4 border-l-amber-500 bg-amber-50/30',
    info: 'border-l-4 border-l-teal-600 bg-white'
  };

  const severityBadgeMeta: Record<NotificationSeverity, { label: string; tone: BadgeTone }> = {
    urgent: { label: 'Urgent', tone: 'danger' },
    soon: { label: 'Coming up', tone: 'warning' },
    info: { label: 'Today', tone: 'primary' }
  };

  const kindLabel = (kind: NotificationKind, severity: NotificationSeverity): string => {
    if (kind === 'chore-review') return 'Needs review';
    if (kind === 'bill-overdue') return 'Overdue';
    if (kind === 'bill-upcoming') return 'Due soon';
    if (kind === 'payday') return 'Payday';
    return severityBadgeMeta[severity].label;
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
</script>

<svelte:head><title>Reminders · Fleck Home Hub</title></svelte:head>

<main class="hub-page max-w-3xl text-stone-900">
  <PageHeader
    eyebrow={formatMediumDate(data.today)}
    title="Reminders"
    description={data.role === 'parent'
      ? 'Pending chore reviews, upcoming bills, payday reminders, and today’s events.'
      : 'Today’s household calendar reminders.'}
  >
    {#snippet actions()}
      {#if data.items.length > 0}
        <Badge tone={data.items.some((i) => i.severity === 'urgent') ? 'danger' : 'primary'}>
          <Icon name="bell" class="h-3 w-3 shrink-0" />
          {data.items.length} active
        </Badge>
      {/if}
    {/snippet}
  </PageHeader>

  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {:else if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status" class="mt-5">{notices[data.notice]}</Notice>
  {/if}

  <section aria-label="Active reminders" class="mt-6 space-y-3">
    {#each data.items as item (item.key)}
      <article
        class={`rounded-2xl border border-stone-200/90 p-5 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-card-hover)] ${severityCardClasses[item.severity]}`}
      >
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0 flex-1">
            <div class="mb-2 flex flex-wrap items-center gap-2">
              <Badge tone={severityBadgeMeta[item.severity].tone}>
                {kindLabel(item.kind, item.severity)}
              </Badge>
            </div>
            <h2 class="text-base font-bold tracking-tight text-stone-950 sm:text-lg">{item.title}</h2>
            <p class="mt-1 text-sm leading-relaxed text-stone-600">{item.detail}</p>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <a
              href={resolve(item.href)}
              class={buttonClasses(item.severity === 'urgent' ? 'primary' : 'soft', 'sm')}
            >{item.actionLabel}</a>
            {#if item.dismissible}
              <form method="POST" action="?/dismiss">
                <input type="hidden" name="key" value={item.key} />
                <button type="submit" class={buttonClasses('ghost', 'sm')}>Dismiss</button>
              </form>
            {/if}
          </div>
        </div>
      </article>
    {:else}
      <EmptyState
        icon="check-circle"
        title="You’re all caught up!"
        description="There are no active reminders right now."
      />
    {/each}
  </section>

  {#if data.dismissedCount > 0}
    <form
      method="POST"
      action="?/restore"
      class="mt-4 flex items-center justify-between rounded-2xl border border-stone-200/90 bg-stone-100/75 px-4 py-3"
    >
      <span class="text-xs font-medium text-stone-600">
        {data.dismissedCount} dismissed {data.dismissedCount === 1 ? 'reminder is' : 'reminders are'} hidden.
      </span>
      <button type="submit" class={buttonClasses('ghost', 'sm')}>
        <Icon name="refresh" class="h-3.5 w-3.5 shrink-0" />
        Restore {data.dismissedCount} dismissed {data.dismissedCount === 1 ? 'reminder' : 'reminders'}
      </button>
    </form>
  {/if}

  <Disclosure class="mt-6 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
    <summary class="text-base font-bold text-stone-950 sm:text-lg">
      <span class="inline-flex items-center gap-2.5">
        <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100 text-stone-700">
          <Icon name="settings" class="h-4 w-4 shrink-0" />
        </span>
        <span>Reminder preferences</span>
      </span>
    </summary>
    <form method="POST" action="?/preferences" class="mt-5 grid gap-3 border-t border-stone-200/70 pt-5">
      {#if data.role === 'parent'}
        <label class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/60 px-4 py-3 transition-colors hover:border-stone-300 has-[:checked]:border-teal-300 has-[:checked]:bg-teal-50/65">
          <input
            type="checkbox"
            name="choreReviews"
            defaultChecked={data.preferences.choreReviews}
            class="h-4 w-4 shrink-0 rounded"
          />
          <span class="text-sm font-medium text-stone-800">Chore submissions awaiting review</span>
        </label>
        <label class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/60 px-4 py-3 transition-colors hover:border-stone-300 has-[:checked]:border-teal-300 has-[:checked]:bg-teal-50/65">
          <input
            type="checkbox"
            name="billsDue"
            defaultChecked={data.preferences.billsDue}
            class="h-4 w-4 shrink-0 rounded"
          />
          <span class="text-sm font-medium text-stone-800">Upcoming and overdue bills</span>
        </label>
        <label class="grid max-w-sm gap-1.5 rounded-xl border border-stone-200/70 bg-stone-50/40 p-4">
          <span class="text-sm font-medium text-stone-800">Remind me this many days before a bill is due (0–30)</span>
          <input
            type="number"
            name="billsLeadDays"
            min="0"
            max="30"
            required
            defaultValue={data.preferences.billsLeadDays}
            class={inputClasses()}
          />
        </label>
        <label class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/60 px-4 py-3 transition-colors hover:border-stone-300 has-[:checked]:border-teal-300 has-[:checked]:bg-teal-50/65">
          <input
            type="checkbox"
            name="payday"
            defaultChecked={data.preferences.payday}
            class="h-4 w-4 shrink-0 rounded"
          />
          <span class="text-sm font-medium text-stone-800">Payday reminders (day before and day of)</span>
        </label>
      {/if}
      <label class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/60 px-4 py-3 transition-colors hover:border-stone-300 has-[:checked]:border-teal-300 has-[:checked]:bg-teal-50/65">
        <input
          type="checkbox"
          name="eventsToday"
          defaultChecked={data.preferences.eventsToday}
          class="h-4 w-4 shrink-0 rounded"
        />
        <span class="text-sm font-medium text-stone-800">Today’s calendar events</span>
      </label>
      <div class="pt-2">
        <button type="submit" class={buttonClasses('primary')}>Save preferences</button>
      </div>
    </form>
  </Disclosure>
</main>
