<script lang="ts">
  import { resolve } from '$app/paths';
  import { viewHeading } from '../../lib/calendar/navigation';
  import { addCalendarDays } from '../../lib/calendar/dates';
  import { formatShortDate } from '../../lib/dates/format';
  import { eventTimeLabel, groupByDate, sortOccurrences } from '../../lib/calendar/presentation';
  import Badge from '../../lib/ui/Badge.svelte';
  import Card from '../../lib/ui/Card.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import { buttonClasses } from '../../lib/ui/styles';
  import GettingReady from './GettingReady.svelte';
  import type { PageData } from './$types';

  type FormResult = { ok?: boolean; message: string };
  type Chore = PageData['sections']['today']['items'][number];

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let child = $derived(data.balances[0]);
  let hasChores = $derived(Object.values(data.counts).some(count => count > 0));
  let actionableTodayCount = $derived(data.counts.today + data.counts.rework + data.counts.overdue);
  let upcoming = $derived(sortOccurrences(data.upcomingEvents));
  let visibleUpcoming = $derived(upcoming.slice(0, 5));
  let hiddenUpcoming = $derived(upcoming.length - visibleUpcoming.length);
  let upcomingGroups = $derived(
    groupByDate(data.today, addCalendarDays(data.today, 6), visibleUpcoming).filter(group => group.events.length)
  );
  let firstHiddenDate = $derived(upcoming[5]?.date ?? data.today);
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const todayLabel = () =>
    new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC'
    }).format(new Date(`${data.today}T00:00:00.000Z`));
</script>

<svelte:head><title>{data.name}'s day · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  <!-- Celebratory Kid Hero Header -->
  <header class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-800 to-teal-950 p-6 text-white shadow-[var(--shadow-card)] sm:p-7">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-teal-200">
          <Icon name="sun" class="h-3.5 w-3.5 text-amber-300" />
          <span>Your day</span>
        </p>
        <h1 class="mt-1.5 text-3xl font-bold tracking-tight text-white sm:text-4xl">{data.name}'s My Day</h1>
        <p class="mt-1 text-sm font-medium text-teal-100/90">{todayLabel()}</p>
      </div>

      <a
        href={resolve('/chores/history?scope=verified')}
        class="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/12 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-inset ring-white/20 transition-colors hover:bg-white/20"
      >
        <Icon name="clock" class="h-3.5 w-3.5" />
        <span>My chore history</span>
      </a>
    </div>

    <div class="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
      {#if !hasChores}
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-teal-50">
          <Icon name="sparkles" class="h-3.5 w-3.5 text-amber-300" />
          All clear today
        </span>
      {:else if actionableTodayCount === 0}
        <span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-3 py-1 text-emerald-100">
          <Icon name="check" class="h-3.5 w-3.5" />
          All caught up for now!
        </span>
      {:else}
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-white">
          {actionableTodayCount} {actionableTodayCount === 1 ? 'thing' : 'things'} to do
        </span>
      {/if}
      {#if data.counts.review > 0}
        <span class="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-amber-100">
          {data.counts.review} waiting for a parent
        </span>
      {/if}
    </div>
  </header>

  {#if form?.message}
    <Notice tone={form.ok ? 'status' : 'alert'} class="mt-4">{form.message}</Notice>
  {/if}

  <GettingReady preparations={data.preparations} />

  <!-- Primary Priority: To do today -->
  <Card ariaLabelledby="todo-today-heading" class="mt-6">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/80">
          <Icon name="check-circle" class="h-4 w-4" />
        </span>
        <h2 id="todo-today-heading" class="text-xl font-bold text-stone-950">To do today</h2>
        {#if data.sections.today.total > 0}
          <Badge tone="primary">{data.sections.today.total}</Badge>
        {/if}
      </div>
      {#if data.sections.today.total > data.sections.today.items.length}
        <a
          href={resolve('/chores/history?scope=today')}
          class="text-sm font-semibold text-teal-800 hover:underline"
        >See all chores due today ({data.sections.today.total})</a>
      {/if}
    </div>

    {#if !hasChores}
      <EmptyState icon="sparkles" description="No chores yet. Enjoy your day!" compact class="mt-4" />
    {:else if !data.sections.today.items.length}
      <p class="mt-3 rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-3.5 text-sm text-stone-600">
        Nothing is due today. Check the other sections below if you want to get ahead.
      </p>
    {:else}
      <p class="mt-2 text-sm text-stone-600">Pick one thing and mark it complete when you are done.</p>
      <div class="mt-3 grid gap-3">
        {#each data.sections.today.items as chore (chore.id)}
          {@render choreCard(chore, true)}
        {/each}
      </div>
    {/if}
  </Card>

  <!-- Compact Earnings Card -->
  {#if child}
    <Card as="article" tone="warm" ariaLabel={`Earnings for ${data.name}`} class="mt-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-900">
            <Icon name="wallet" class="h-4 w-4" />
          </span>
          <h2 class="text-xl font-bold text-stone-950">My earnings</h2>
        </div>
        <a
          href={resolve('/earnings/[childId]', { childId: child.id })}
          class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-amber-100/70"
        >
          See my payment history
          <Icon name="chevron-right" class="h-3.5 w-3.5" />
        </a>
      </div>

      <div class="mt-4 grid gap-2.5 sm:grid-cols-2">
        <p class="rounded-xl border border-teal-200/90 bg-white px-4 py-3 text-base font-bold tabular-nums text-teal-950 shadow-2xs">
          Verified earnings owed: {money(child.owed)}
        </p>
        <p class="rounded-xl border border-amber-200/90 bg-white px-4 py-3 text-base font-bold tabular-nums text-amber-950 shadow-2xs">
          Waiting for verification: {money(child.pendingCents)}
        </p>
      </div>

      <div class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-stone-700 tabular-nums">
        <p>Paid so far: {money(child.paid)}</p>
        <p>Total verified earnings: {money(child.earned)}</p>
      </div>
      <p class="mt-2 text-xs text-stone-600">Pending money is not earned until a parent checks your work.</p>
    </Card>
  {/if}

  <!-- Actionable: Needs rework -->
  <section
    aria-labelledby="rework-heading"
    class={data.sections.rework.items.length
      ? 'mt-5 rounded-2xl border border-rose-200/90 bg-white p-5 shadow-[var(--shadow-card)]'
      : 'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-3'}
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2
          id="rework-heading"
          class={data.sections.rework.items.length ? 'text-xl font-bold text-stone-950' : 'text-sm font-bold text-stone-700'}
        >Needs rework</h2>
        {#if data.sections.rework.total > 0}
          <Badge tone="danger">{data.sections.rework.total}</Badge>
        {/if}
      </div>
      {#if data.sections.rework.total > data.sections.rework.items.length}
        <a href={resolve('/chores/history?scope=rework')} class="text-sm font-semibold text-teal-800 hover:underline">
          See all work needing another try ({data.sections.rework.total})
        </a>
      {/if}
    </div>
    {#if data.sections.rework.items.length}
      <p class="mt-1.5 text-sm text-stone-600">A parent left a note. Finish the work, then mark it complete again.</p>
      <div class="mt-3 grid gap-3">
        {#each data.sections.rework.items as chore (chore.id)}
          {@render choreCard(chore, true)}
        {/each}
      </div>
    {:else}
      <p class="text-xs text-stone-500">Nothing needs another try right now.</p>
    {/if}
  </section>

  <!-- Actionable: Overdue -->
  <section
    aria-labelledby="overdue-heading"
    class={data.sections.overdue.items.length
      ? 'mt-5 rounded-2xl border border-amber-200/90 bg-white p-5 shadow-[var(--shadow-card)]'
      : 'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-3'}
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2
          id="overdue-heading"
          class={data.sections.overdue.items.length ? 'text-xl font-bold text-stone-950' : 'text-sm font-bold text-stone-700'}
        >Overdue</h2>
        {#if data.sections.overdue.total > 0}
          <Badge tone="danger">{data.sections.overdue.total}</Badge>
        {/if}
      </div>
      {#if data.sections.overdue.total > data.sections.overdue.items.length}
        <a href={resolve('/chores/history?scope=overdue')} class="text-sm font-semibold text-teal-800 hover:underline">
          See all overdue chores ({data.sections.overdue.total})
        </a>
      {/if}
    </div>
    {#if data.sections.overdue.items.length}
      <p class="mt-1.5 text-sm text-stone-600">These are past their due date. Do what you can, then mark them complete.</p>
      <div class="mt-3 grid gap-3">
        {#each data.sections.overdue.items as chore (chore.id)}
          {@render choreCard(chore, true)}
        {/each}
      </div>
    {:else}
      <p class="text-xs text-stone-500">Nothing is overdue. Nice work staying on top of it.</p>
    {/if}
  </section>

  <!-- Awaiting approval -->
  <section
    aria-labelledby="approval-heading"
    class={data.sections.review.items.length
      ? 'mt-5 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[var(--shadow-card)]'
      : 'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-3'}
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2
          id="approval-heading"
          class={data.sections.review.items.length ? 'text-xl font-bold text-stone-950' : 'text-sm font-bold text-stone-700'}
        >Awaiting approval</h2>
        {#if data.sections.review.total > 0}
          <Badge tone="warning">{data.sections.review.total}</Badge>
        {/if}
      </div>
      {#if data.sections.review.total > data.sections.review.items.length}
        <a href={resolve('/chores/history?scope=review')} class="text-sm font-semibold text-teal-800 hover:underline">
          See all work waiting for a parent ({data.sections.review.total})
        </a>
      {/if}
    </div>
    {#if data.sections.review.items.length}
      <p class="mt-1.5 text-sm text-stone-600">You finished these. A parent will check them soon. Nice work!</p>
      <div class="mt-3 grid gap-3">
        {#each data.sections.review.items as chore (chore.id)}
          {@render choreCard(chore, false)}
        {/each}
      </div>
    {:else}
      <p class="text-xs text-stone-500">Nothing is waiting for a parent right now.</p>
    {/if}
  </section>

  <!-- Coming up soon -->
  <section
    aria-labelledby="upcoming-chores-heading"
    class={data.sections.upcoming.items.length
      ? 'mt-5 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[var(--shadow-card)]'
      : 'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-3'}
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2
          id="upcoming-chores-heading"
          class={data.sections.upcoming.items.length ? 'text-xl font-bold text-stone-950' : 'text-sm font-bold text-stone-700'}
        >Coming up soon</h2>
        {#if data.sections.upcoming.total > 0}
          <Badge tone="neutral">{data.sections.upcoming.total}</Badge>
        {/if}
      </div>
      {#if data.sections.upcoming.total > data.sections.upcoming.items.length}
        <a href={resolve('/chores/history?scope=upcoming')} class="text-sm font-semibold text-teal-800 hover:underline">
          See all upcoming chores ({data.sections.upcoming.total})
        </a>
      {/if}
    </div>
    {#if data.sections.upcoming.items.length}
      <p class="mt-1.5 text-sm text-stone-600">These are due in the next few days. You do not need to do them today.</p>
      <div class="mt-3 grid gap-3">
        {#each data.sections.upcoming.items as chore (chore.id)}
          {@render choreCard(chore, false)}
        {/each}
      </div>
    {:else}
      <p class="text-xs text-stone-500">Nothing is coming up in the next few days.</p>
    {/if}
  </section>

  <!-- Later -->
  {#if data.sections.later.total}
    <Card ariaLabelledby="later-heading" class="mt-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h2 id="later-heading" class="text-xl font-bold text-stone-950">Later</h2>
          <Badge tone="neutral">{data.sections.later.total}</Badge>
        </div>
        {#if data.sections.later.total > data.sections.later.items.length}
          <a href={resolve('/chores/history?scope=later')} class="text-sm font-semibold text-teal-800 hover:underline">
            See all later chores ({data.sections.later.total})
          </a>
        {/if}
      </div>
      <p class="mt-1.5 text-sm text-stone-600">These are farther away. You can see them now so nothing surprises you.</p>
      <div class="mt-3 grid gap-3">
        {#each data.sections.later.items as chore (chore.id)}
          {@render choreCard(chore, false)}
        {/each}
      </div>
    </Card>
  {/if}

  <!-- Recently completed -->
  <section
    aria-labelledby="completed-heading"
    class={data.sections.verified.items.length
      ? 'mt-5 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[var(--shadow-card)]'
      : 'mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200/80 bg-white/80 px-4 py-3'}
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <h2
          id="completed-heading"
          class={data.sections.verified.items.length ? 'text-xl font-bold text-stone-950' : 'text-sm font-bold text-stone-700'}
        >Recently completed</h2>
        {#if data.sections.verified.total > 0}
          <Badge tone="success">{data.sections.verified.total}</Badge>
        {/if}
      </div>
      <a href={resolve('/chores/history?scope=verified')} class="text-sm font-semibold text-teal-800 hover:underline">
        My history
      </a>
    </div>
    {#if data.sections.verified.items.length}
      <div class="mt-3 grid gap-3">
        {#each data.sections.verified.items as chore (chore.id)}
          {@render choreCard(chore, false)}
        {/each}
      </div>
    {:else}
      <p class="text-xs text-stone-500">Finished chores will show up here after a parent approves them.</p>
    {/if}
  </section>

  <!-- Family dinners & Coming up -->
  <div class="mt-6 grid gap-5 md:grid-cols-2">
    <Card ariaLabelledby="family-dinners-heading">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-900">
            <Icon name="utensils" class="h-4 w-4" />
          </span>
          <h2 id="family-dinners-heading" class="text-lg font-bold text-stone-950">Family dinners</h2>
        </div>
        <a
          href={resolve(`/meals?date=${data.today}`)}
          class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
        >
          See the full week
          <Icon name="chevron-right" class="h-3.5 w-3.5" />
        </a>
      </div>
      <p class="mt-1.5 text-xs text-stone-500">Only dinners your family chose to share.</p>

      <ul class="mt-3 divide-y divide-stone-200/80 text-sm">
        {#each data.dinnerDays as day (day.date)}
          <li class="py-2.5 first:pt-0 last:pb-0">
            <div class="flex items-center gap-2">
              <h3 class="font-semibold text-stone-900">{day.label}</h3>
              {#if day.isToday}<Badge tone="primary">Today</Badge>{/if}
            </div>
            {#if day.meals.length}
              <ul class="mt-1 space-y-0.5 text-stone-700">
                {#each day.meals as meal (meal.id)}
                  <li>{meal.title}{#if meal.time} · <span class="text-stone-500">{meal.time}</span>{/if}</li>
                {/each}
              </ul>
            {:else}
              <p class="mt-0.5 text-xs text-stone-400">No shared dinner planned.</p>
            {/if}
          </li>
        {/each}
      </ul>
    </Card>

    <Card ariaLabelledby="family-plans-heading">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/80">
            <Icon name="calendar" class="h-4 w-4" />
          </span>
          <h2 id="family-plans-heading" class="text-lg font-bold text-stone-950">Coming up</h2>
        </div>
        <a
          href={resolve(`/calendar?date=${data.today}&view=week`)}
          class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
        >
          View calendar
          <Icon name="chevron-right" class="h-3.5 w-3.5" />
        </a>
      </div>

      {#if !data.upcomingEvents.length}
        <p class="mt-4 rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-5 text-sm text-stone-600">
          Nothing coming up in the next seven days.
        </p>
      {:else}
        <div class="mt-4 space-y-3.5">
          {#each upcomingGroups as group (group.date)}
            <div>
              <h3 class="text-xs font-semibold uppercase tracking-wide text-stone-500">{viewHeading(group.date, 'day')}</h3>
              <ul class="mt-1.5 space-y-1.5">
                {#each group.events as event (event.id)}
                  <li>
                    <a
                      href={resolve(`/calendar?date=${group.date}&view=day`)}
                      class="flex items-baseline gap-2.5 rounded-xl border border-stone-200/80 bg-stone-50/60 px-3 py-2 text-sm transition-colors hover:border-teal-300 hover:bg-teal-50/50"
                    >
                      <span class="shrink-0 font-semibold tabular-nums text-teal-800">{eventTimeLabel(event)}</span>
                      <span class="font-medium text-stone-900">{event.title}</span>
                    </a>
                  </li>
                {/each}
              </ul>
            </div>
          {/each}
        </div>
        {#if hiddenUpcoming > 0}
          <p class="mt-3 text-sm">
            <a href={resolve(`/calendar?date=${firstHiddenDate}&view=day`)} class="font-semibold text-teal-800 hover:underline">
              +{hiddenUpcoming} more
            </a>
          </p>
        {/if}
      {/if}
    </Card>
  </div>

  <footer class="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200/90 pt-5 text-sm">
    <a href={resolve('/settings/sessions')} class="inline-flex min-h-10 items-center gap-1.5 font-medium text-stone-600 hover:text-teal-900">
      <Icon name="lock" class="h-4 w-4" />
      <span>Signed-in devices</span>
    </a>
    <form method="POST" action={resolve('/sign-out')}>
      <button class={buttonClasses('ghost', 'sm')}>
        <Icon name="log-out" class="h-4 w-4" />
        <span>Sign out</span>
      </button>
    </form>
  </footer>
</main>

{#snippet choreCard(chore: Chore, allowAction: boolean)}
  <article
    class="rounded-2xl border border-stone-200/90 bg-stone-50/75 p-4 transition-colors"
    aria-label={`Chore: ${chore.title}`}
  >
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <h3 class="text-lg font-bold text-stone-950">{chore.title}</h3>
        {#if chore.description}
          <p class="mt-1 text-sm text-stone-700">{chore.description}</p>
        {/if}
      </div>
      {#if chore.rewardCents}
        <Badge tone="parent">{money(chore.rewardCents)} reward</Badge>
      {/if}
    </div>

    <div class="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-stone-600">
      <span>Due <time datetime={chore.dueDate}>{formatShortDate(chore.dueDate)}</time></span>
      {#if chore.status === 'todo'}
        <Badge tone={chore.dueDate < data.today ? 'danger' : 'neutral'}>
          {chore.dueDate < data.today ? 'Overdue' : 'To do'}
        </Badge>
      {:else if chore.status === 'pending_verification'}
        <Badge tone="warning">Waiting for parent verification</Badge>
      {:else if chore.status === 'needs_rework'}
        <Badge tone="danger">Needs rework</Badge>
      {:else}
        <Badge tone="success">
          {chore.rewardCents ? `Approved! You earned ${money(chore.rewardCents)}!` : 'Approved! Great work!'}
        </Badge>
      {/if}
    </div>

    {#if chore.status === 'needs_rework' && chore.reworkReason}
      <p class="mt-2.5 rounded-xl border border-amber-200/90 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-950">
        {chore.reworkReason}
      </p>
    {/if}

    {#if allowAction && (chore.status === 'todo' || chore.status === 'needs_rework')}
      <form method="POST" action="?/transition" class="mt-3.5">
        <input type="hidden" name="id" value={chore.id} />
        <button
          name="action"
          value="submit"
          class="inline-flex min-h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-teal-700 px-6 py-3.5 text-base font-bold text-white shadow-xs transition-all hover:bg-teal-800 active:translate-y-px sm:w-auto"
        >
          <Icon name="check" class="h-5 w-5" strokeWidth={2.2} />
          <span>Mark complete</span>
        </button>
      </form>
    {:else if chore.status === 'todo'}
      <p class="mt-2 text-xs text-stone-500">You do not need to do this today.</p>
    {/if}
  </article>
{/snippet}
