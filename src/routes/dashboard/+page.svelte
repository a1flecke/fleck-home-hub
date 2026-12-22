<script lang="ts">
  import { recipeAttribution } from '../../lib/meals/recipe-link';
  import RecipeCredit from '../../lib/meals/RecipeCredit.svelte';
  import RecipeDetails from '../../lib/meals/RecipeDetails.svelte';
  import { resolve } from '$app/paths';
  import Disclosure from '../calendar/Disclosure.svelte';
  import { viewHeading } from '../../lib/calendar/navigation';
  import { addCalendarDays } from '../../lib/calendar/dates';
  import { formatMonthDay, formatShortDate } from '../../lib/dates/format';
  import { eventTimeLabel, groupByDate, sortOccurrences } from '../../lib/calendar/presentation';
  import { memberInitials } from '../../lib/navigation/app-shell';
  import Badge from '../../lib/ui/Badge.svelte';
  import Card from '../../lib/ui/Card.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import { buttonClasses } from '../../lib/ui/styles';
  import GettingReady from './GettingReady.svelte';
  import KidDay from './KidDay.svelte';
  import type { PageData } from './$types';

  type PayoutError = { child: string; amount: string; date: string; note: string; requestId: string };
  type FormResult = {
    ok?: boolean;
    message: string;
    createError?: { title: string; description: string; assignee: string; dueDate: string; reward: string; shared?: boolean };
    correctionError?: { id: string; reason: string };
    payoutError?: PayoutError;
    reworkError?: { id: string; reason: string };
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let createError = $derived(form?.createError);
  let createTitle = $derived(createError?.title ?? '');
  let createDescription = $derived(createError?.description ?? '');
  let createDueDate = $derived(createError?.dueDate ?? '');
  let createReward = $derived(createError?.reward ?? '');
  const upcomingPreviewLimit = 5;
  let upcoming = $derived(sortOccurrences(data.upcomingEvents));
  let visibleUpcoming = $derived(upcoming.slice(0, upcomingPreviewLimit));
  let hiddenUpcoming = $derived(upcoming.length - visibleUpcoming.length);
  let upcomingGroups = $derived(
    groupByDate(data.today, addCalendarDays(data.today, 6), visibleUpcoming).filter(group => group.events.length)
  );
  let firstHiddenDate = $derived(upcoming[upcomingPreviewLimit]?.date ?? data.today);
  let balances = $derived.by(() => {
    let values = $state(
      data.balances.map(balance => {
        const rejected = form?.payoutError?.child === balance.id ? form.payoutError : undefined;
        return {
          ...balance,
          payouts: balance.payouts.map(payment => ({
            ...payment,
            correctionInput: form?.correctionError?.id === payment.id ? form.correctionError.reason : ''
          })),
          paymentAmount: rejected ? rejected.amount : balance.paymentAmount,
          paymentDate: rejected?.date ?? balance.paymentDate,
          paymentNote: rejected?.note ?? '',
          requestId: rejected?.requestId ?? balance.requestId
        };
      })
    );
    return values;
  });
  const attentionScopes = ['review', 'overdue', 'today', 'upcoming', 'later', 'rework'] as const;
  const sectionTitles = {
    review: 'Waiting for review',
    overdue: 'Overdue',
    today: 'Due today',
    upcoming: 'Coming up',
    later: 'Later',
    rework: 'Needs rework',
    verified: 'Recently completed'
  } as const;
  const sectionLinks = {
    review: 'View all waiting for review',
    overdue: 'View all overdue chores',
    today: 'View all chores due today',
    upcoming: 'View all upcoming chores',
    later: 'View all later chores',
    rework: 'View all chores needing rework',
    verified: 'View all completed chores'
  } as const;
  let attention = $derived(attentionScopes.filter(scope => data.sections[scope].total > 0));
  let hasChores = $derived(attention.length > 0 || data.sections.verified.total > 0);
  let pendingTotal = $derived(data.counts.review);
  let pendingCents = $derived(data.pendingRewards);
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const todayLabel = () =>
    new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC'
    }).format(new Date(`${data.today}T00:00:00.000Z`));
</script>

<svelte:head><title>My day · Fleck Home Hub</title></svelte:head>

{#if data.role === 'kid'}
  <KidDay {data} {form} />
{:else}
  <main class="mx-auto max-w-6xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
    <header class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p class="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-800">
          <Icon name="sun" class="h-3.5 w-3.5 text-amber-600" />
          <span>{todayLabel()}</span>
        </p>
        <h1 class="mt-1.5 text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl">
          Hello, {data.name}
        </h1>
        <p class="mt-1 text-sm font-medium text-stone-500">Parent dashboard</p>
      </div>

      <nav aria-label="Chore shortcuts" class="flex flex-wrap items-center gap-2 text-sm">
        <a
          href={resolve('/verify')}
          class={buttonClasses(pendingTotal > 0 ? 'primary' : 'soft', 'sm')}
        >
          <Icon name="check-circle" class="h-4 w-4" />
          <span>Review chores{pendingTotal ? ` (${pendingTotal})` : ''}</span>
        </a>
        <a href={resolve('/chores/series')} class={buttonClasses('ghost', 'sm')}>
          <Icon name="repeat" class="h-4 w-4" />
          <span>Recurring chores{data.activeSeries ? ` (${data.activeSeries})` : ''}</span>
        </a>
        <a href={resolve('/chores/history?scope=verified')} class={buttonClasses('ghost', 'sm')}>
          <Icon name="clock" class="h-4 w-4" />
          <span>Chore history</span>
        </a>
      </nav>
    </header>

    {#if data.onboardingPending}
      <Card ariaLabel="Family setup" tone="subtle" padding="compact" class="mt-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-start gap-3">
            <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
              <Icon name="sparkles" class="h-4 w-4" />
            </span>
            <div>
              <h2 class="text-base font-bold text-teal-950">Make yourself at home</h2>
              <p class="mt-0.5 text-sm text-teal-900/90">Your setup progress is saved. You can use the dashboard at any time.</p>
            </div>
          </div>
          <a class={buttonClasses('primary', 'sm')} href={resolve('/onboarding')}>Continue family setup</a>
        </div>
      </Card>
    {:else if data.showWelcome}
      <Card ariaLabel="Welcome home" tone="subtle" padding="compact" class="mt-5">
        <div class="flex items-start gap-3">
          <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
            <Icon name="sparkles" class="h-4 w-4" />
          </span>
          <div>
            <h2 class="text-base font-bold text-teal-950">Welcome home!</h2>
            <p class="mt-0.5 text-sm text-teal-900/90">Your family’s hub is ready. Use the navigation to plan your day, or start with a chore below.</p>
          </div>
        </div>
      </Card>
    {/if}

    {#if pendingTotal}
      <Card ariaLabel="Review status" tone="warm" padding="compact" class="mt-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-start gap-3">
            <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-900">
              <Icon name="check-circle" class="h-5 w-5" />
            </span>
            <div>
              <h2 class="text-base font-bold text-stone-950">Chores waiting for you</h2>
              <p class="mt-0.5 text-sm">
                <a href={resolve('/verify')} class="font-semibold text-teal-900 underline decoration-teal-700/50 underline-offset-2 hover:text-teal-700">
                  {pendingTotal} {pendingTotal === 1 ? 'submission is' : 'submissions are'} waiting for review · {money(pendingCents)} in pending rewards.
                </a>
              </p>
              <p class="mt-0.5 text-xs text-stone-600">Pending rewards are not earned until you verify them.</p>
            </div>
          </div>
        </div>
      </Card>
    {/if}

    {#if data.notice === 'created'}
      <Notice tone="status" class="mt-4">Chore added.</Notice>
    {/if}
    {#if form?.message}
      <Notice tone={form.ok ? 'status' : 'alert'} class="mt-4">{form.message}</Notice>
    {/if}

    <GettingReady preparations={data.preparations} />

    <!-- Today at a Glance Bento Grid -->
    <div class="mt-6 grid gap-5 lg:grid-cols-12">
      <!-- Coming up -->
      <Card ariaLabelledby="coming-up-heading" class="flex flex-col justify-between lg:col-span-6">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/80">
                <Icon name="calendar" class="h-4 w-4" />
              </span>
              <h2 id="coming-up-heading" class="text-lg font-bold text-stone-950">Coming up</h2>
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
            <div class="mt-4 space-y-4">
              {#each upcomingGroups as group (group.date)}
                <div>
                  <h3 class="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    {viewHeading(group.date, 'day')}
                  </h3>
                  <ul class="mt-1.5 space-y-1.5">
                    {#each group.events as event (event.id)}
                      <li>
                        <a
                          href={resolve(`/calendar?date=${group.date}&view=day`)}
                          class="group flex items-baseline gap-2.5 rounded-xl border border-stone-200/80 bg-stone-50/60 px-3 py-2 text-sm transition-colors hover:border-teal-300 hover:bg-teal-50/50"
                        >
                          <span class="shrink-0 font-semibold tabular-nums text-teal-800">{eventTimeLabel(event)}</span>
                          <span class="font-medium text-stone-900 group-hover:text-teal-950">{event.title}</span>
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
        </div>

        <div class="mt-4 border-t border-stone-200/70 pt-3">
          <a
            href={resolve(`/calendar?date=${data.today}&view=day`)}
            class="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
          >
            <Icon name="plus" class="h-4 w-4" />
            <span>Add an event</span>
          </a>
        </div>
      </Card>

      <!-- Tonight's meal -->
      <Card ariaLabel="Tonight's meal" tone="warm" class="flex flex-col justify-between lg:col-span-6">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-900">
                <Icon name="utensils" class="h-4 w-4" />
              </span>
              <h2 class="text-lg font-bold text-stone-950">Tonight's meal</h2>
            </div>
            <a
              href={resolve(`/meals?date=${data.today}`)}
              class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-amber-100/70"
            >
              Open today in the planner
              <Icon name="chevron-right" class="h-3.5 w-3.5" />
            </a>
          </div>

          {#if data.meals.length}
            <div class="mt-4 space-y-3">
              {#each data.meals as meal (meal.id)}
                {@const attribution = recipeAttribution(meal.source, meal.recipeUrl)}
                <article class="rounded-xl border border-amber-200/80 bg-white/90 p-4 shadow-2xs">
                  <div class="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 class="text-base font-bold text-stone-950">{meal.title}</h3>
                    <div class="flex flex-wrap items-center gap-1.5">
                      {#if meal.time}<Badge tone="neutral">{meal.time}</Badge>{/if}
                      {#if meal.servings}<Badge tone="neutral">Serves {meal.servings}</Badge>{/if}
                    </div>
                  </div>
                  <div class="mt-1.5 text-sm">
                    <RecipeCredit source={meal.source} recipeUrl={meal.recipeUrl} />
                    <RecipeDetails details={meal.recipeDetails} />
                  </div>
                  {#if meal.ingredients}
                    {#if attribution?.verifiedSource}
                      <p class="mt-2.5 text-xs font-semibold uppercase tracking-wide text-stone-500">Family-entered ingredients</p>
                    {/if}
                    <p class="mt-1.5 whitespace-pre-line text-sm text-stone-700">{meal.ingredients}</p>
                  {/if}
                </article>
              {/each}
            </div>
          {:else}
            <p class="mt-4 rounded-xl border border-dashed border-amber-300/80 bg-white/60 px-4 py-5 text-sm text-stone-700">
              No meals planned for today.
            </p>
          {/if}
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-2 border-t border-amber-200/70 pt-3 text-sm">
          <a href={resolve(`/meals/shop?week=${data.today}`)} class={buttonClasses('soft', 'sm')}>
            <Icon name="shopping-bag" class="h-3.5 w-3.5" />
            <span>Shop this week</span>
          </a>
          <a href={resolve('/meals/again')} class={buttonClasses('ghost', 'sm')}>
            <Icon name="repeat" class="h-3.5 w-3.5" />
            <span>Plan a favorite again</span>
          </a>
        </div>
      </Card>

      <!-- Next seven dinners -->
      <Card
        ariaLabel="Next seven dinners"
        class={data.expenseSummary ? 'lg:col-span-7' : 'lg:col-span-12'}
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-bold text-stone-950">Next seven dinners</h2>
            <p class="mt-0.5 text-xs font-medium text-stone-500">
              Today through {formatMonthDay(data.dinnerEnd)} · {data.missingDinnerDays.length
                ? `${data.missingDinnerDays.length} ${data.missingDinnerDays.length === 1 ? 'night still needs' : 'nights still need'} a plan.`
                : 'Every night has a plan.'}
            </p>
          </div>
          <a
            href={resolve('/meals')}
            class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
          >
            Open the weekly planner
            <Icon name="chevron-right" class="h-3.5 w-3.5" />
          </a>
        </div>

        <ul class="mt-4 divide-y divide-stone-200/80 text-sm">
          {#each data.dinnerDays as day (day.date)}
            <li class="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="font-semibold text-stone-900">{day.label}</h3>
                  {#if day.isToday}
                    <Badge tone="primary">Today</Badge>
                  {/if}
                </div>
                {#if day.meals.length}
                  <p class="mt-0.5 truncate text-stone-700">
                    {day.meals.map(meal => (meal.time ? `${meal.title} (${meal.time})` : meal.title)).join(', ')}
                  </p>
                {:else}
                  <p class="mt-0.5 text-stone-400">No dinner planned.</p>
                {/if}
              </div>
              {#if day.meals.length}
                <a
                  href={resolve(`/meals?date=${day.date}`)}
                  aria-label={`Open meals for ${day.date}`}
                  class="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-50"
                >Open day</a>
              {:else}
                <a
                  href={resolve(`/meals?date=${day.date}&plan=1#add-meal`)}
                  aria-label={`Plan dinner for ${day.date}`}
                  class="shrink-0 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:border-teal-300 hover:bg-teal-50"
                >Plan dinner</a>
              {/if}
            </li>
          {/each}
        </ul>
      </Card>

      <!-- Bills due soon -->
      {#if data.expenseSummary}
        {@const bills = data.expenseSummary}
        <Card ariaLabelledby="bills-heading" class="flex flex-col justify-between lg:col-span-5">
          <div>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2.5">
                <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                  <Icon name="wallet" class="h-4 w-4" />
                </span>
                <h2 id="bills-heading" class="text-lg font-bold text-stone-950">Bills due soon</h2>
              </div>
              <a
                href={resolve('/expenses')}
                class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
              >
                View all expenses
                <Icon name="chevron-right" class="h-3.5 w-3.5" />
              </a>
            </div>

            {#if bills.overdueCount === 0 && bills.upcomingCount === 0}
              <p class="mt-4 rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-5 text-sm text-stone-600">
                No unpaid bills due in the next seven days.
              </p>
            {:else}
              <div class="mt-3 flex flex-wrap gap-2">
                {#if bills.overdueCount > 0}
                  <Badge tone="danger">{bills.overdueCount} overdue · {money(bills.overdueCents)}</Badge>
                {/if}
                {#if bills.upcomingCount > 0}
                  <Badge tone="warning">{bills.upcomingCount} due this week · {money(bills.upcomingCents)}</Badge>
                {/if}
              </div>
              <ul class="mt-3 divide-y divide-stone-200/80">
                {#each bills.items as item (`${item.id}/${item.date}`)}
                  <li class="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                    <div class="min-w-0">
                      <p class="truncate font-semibold text-stone-900">{item.title}</p>
                      <p class={item.overdue ? 'text-xs font-medium text-rose-700' : 'text-xs text-stone-500'}>
                        {item.overdue ? 'Overdue' : 'Due'} <time datetime={item.date}>{formatShortDate(item.date)}</time>
                      </p>
                    </div>
                    <p class="shrink-0 font-bold tabular-nums text-stone-950">{money(item.amountCents)}</p>
                  </li>
                {/each}
              </ul>
              {#if bills.overdueCount + bills.upcomingCount > bills.items.length}
                <p class="mt-2 text-xs font-medium text-stone-500">
                  +{bills.overdueCount + bills.upcomingCount - bills.items.length} more on the expenses page.
                </p>
              {/if}
            {/if}
          </div>
        </Card>
      {/if}
    </div>

    <!-- Family Balances ("Earnings") -->
    {#if data.balances.length}
      <Card ariaLabelledby="earnings-heading" class="mt-6">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-900">
              <Icon name="wallet" class="h-4 w-4" />
            </span>
            <h2 id="earnings-heading" class="text-lg font-bold text-stone-950">Earnings</h2>
          </div>
          {#if data.payday}
            <Badge tone="primary">Next payday: {data.payday.next}</Badge>
          {/if}
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-2">
          {#each balances as balance (balance.id)}
            <article
              aria-label={`Earnings for ${balance.name}`}
              class="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-stone-50/60 p-4"
            >
              <div>
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-bold text-amber-900"
                    >
                      {memberInitials(balance.name)}
                    </span>
                    <h3 class="text-base font-bold text-stone-950">{balance.name}</h3>
                  </div>
                  <a
                    href={resolve('/earnings/[childId]', { childId: balance.id })}
                    class="text-xs font-semibold text-teal-800 hover:underline"
                  >
                    {balance.payoutCount === 0 ? 'Payment history' : `View all ${balance.payoutCount} payments`}
                  </a>
                </div>

                <div class="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <p class={`rounded-lg border px-2.5 py-2 ${balance.owed > 0 ? 'border-teal-200 bg-teal-50/90 font-semibold text-teal-950' : 'border-stone-200/80 bg-white text-stone-700'}`}>
                    Verified earnings owed: {money(balance.owed)}
                  </p>
                  <p class={`rounded-lg border px-2.5 py-2 ${balance.pendingCents > 0 ? 'border-amber-200 bg-amber-50 font-semibold text-amber-950' : 'border-stone-200/80 bg-white text-stone-700'}`}>
                    Waiting for verification: {money(balance.pendingCents)}
                  </p>
                  <p class="rounded-lg border border-stone-200/70 bg-white/80 px-2.5 py-1.5 text-stone-600">
                    Paid so far: {money(balance.paid)}
                  </p>
                  <p class="rounded-lg border border-stone-200/70 bg-white/80 px-2.5 py-1.5 text-stone-600">
                    Total verified earnings: {money(balance.earned)}
                  </p>
                </div>

                {#if balance.owed > 0 || form?.payoutError?.child === balance.id}
                  <Disclosure
                    class="mt-3 rounded-xl border border-stone-200/90 bg-white p-3.5"
                    expanded={form?.payoutError?.child === balance.id}
                  >
                    <summary class="text-sm font-semibold text-teal-900">Record a payment</summary>
                    <p class="mt-2 text-xs text-stone-600">Record money you have already paid; this does not transfer money.</p>
                    <form method="POST" action="?/payout" class="mt-3 grid gap-3">
                      <input type="hidden" name="child" value={balance.id} />
                      <input type="hidden" name="requestId" value={balance.requestId} />
                      <div class="grid gap-3 sm:grid-cols-2">
                        <label>
                          Payment amount
                          <input
                            name="amount"
                            type="number"
                            min="0.01"
                            max={(balance.owed / 100).toFixed(2)}
                            step="0.01"
                            required
                            defaultValue={balance.paymentAmount}
                            class="mt-1 block w-full rounded-xl border px-3 py-2.5"
                          />
                        </label>
                        <label>
                          Payment date
                          <input
                            name="date"
                            type="date"
                            bind:value={balance.paymentDate}
                            max={data.today}
                            required
                            class="mt-1 block w-full rounded-xl border px-3 py-2.5"
                          />
                        </label>
                      </div>
                      <label>
                        Payment note
                        <input
                          name="note"
                          maxlength="1000"
                          defaultValue={balance.paymentNote}
                          class="mt-1 block w-full rounded-xl border px-3 py-2.5"
                        />
                      </label>
                      <div>
                        <button disabled={balance.owed <= 0} class={buttonClasses('primary', 'sm')}>Record payment</button>
                      </div>
                    </form>
                  </Disclosure>
                {/if}

                {#if balance.payouts.length}
                  <div class="mt-3 border-t border-stone-200/80 pt-3">
                    <h4 class="text-xs font-semibold uppercase tracking-wide text-stone-500">Recent payments</h4>
                    <div class="mt-2 space-y-2">
                      {#each balance.payouts as payment (payment.id)}
                        <div class="rounded-lg border border-stone-200/70 bg-white px-3 py-2 text-sm">
                          <div class="flex flex-wrap items-baseline justify-between gap-2">
                            <p class="font-semibold tabular-nums text-stone-900">
                              <time datetime={payment.paidDate}>{formatShortDate(payment.paidDate)}</time> · {money(payment.amountCents)}{payment.reversalReason ? ' · Corrected' : ''}
                            </p>
                          </div>
                          {#if payment.note}<p class="mt-0.5 text-xs text-stone-700">{payment.note}</p>{/if}
                          {#if payment.reversalReason}
                            <p class="mt-1 text-xs font-medium text-amber-900">Correction: {payment.reversalReason}</p>
                          {:else}
                            <Disclosure class="mt-1.5" expanded={form?.correctionError?.id === payment.id}>
                              <summary class="text-xs font-semibold text-stone-600">Correct this payment</summary>
                              <p class="mt-2 text-xs text-stone-600">
                                This reverses the whole record and restores the amount owed; it does not transfer money.
                              </p>
                              <form method="POST" action="?/reversePayout" class="mt-2 grid gap-2">
                                <input type="hidden" name="id" value={payment.id} />
                                <label>
                                  Correction reason
                                  <input
                                    name="reason"
                                    required
                                    maxlength="1000"
                                    defaultValue={payment.correctionInput}
                                    class="mt-1 block w-full rounded-xl border px-3 py-2"
                                  />
                                </label>
                                <div>
                                  <button class={buttonClasses('secondary', 'sm')}>Record correction</button>
                                </div>
                              </form>
                            </Disclosure>
                          {/if}
                        </div>
                      {/each}
                    </div>
                  </div>
                {/if}
              </div>
            </article>
          {/each}
        </div>
      </Card>
    {/if}

    <!-- Add a chore quick panel -->
    <div id="add-chore" class="mt-6">
      <Disclosure
        class="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[var(--shadow-card)]"
        expanded={!!createError}
      >
        <summary class="text-base font-bold text-stone-950">Add a chore</summary>
        {#if data.children.length}
          <form method="POST" action="?/create" class="mt-4 grid gap-4">
            <label>
              Chore title
              <input name="title" required maxlength="120" defaultValue={createTitle} class="mt-1 block w-full rounded-xl border px-3.5 py-2.5" />
            </label>
            <div class="grid gap-4 sm:grid-cols-3">
              <label>
                Assigned child
                <select name="assignee" class="mt-1 block w-full rounded-xl border px-3.5 py-2.5">
                  {#each data.children as child (child.id)}
                    <option value={child.id} selected={child.id === createError?.assignee}>{child.name}</option>
                  {/each}
                </select>
              </label>
              <label>
                Due date
                <input name="dueDate" type="date" required bind:value={createDueDate} class="mt-1 block w-full rounded-xl border px-3.5 py-2.5" />
              </label>
              <label>
                Reward in dollars
                <input name="reward" type="number" min="0" max="1000000" step="0.01" defaultValue={createReward} class="mt-1 block w-full rounded-xl border px-3.5 py-2.5" />
              </label>
            </div>
            <label>
              Description (optional)
              <textarea name="description" rows="2" maxlength="1000" bind:value={createDescription} class="mt-1 block w-full rounded-xl border px-3.5 py-2.5"></textarea>
            </label>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <label class="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-stone-700">
                <input type="checkbox" name="shared" value="yes" defaultChecked={createError?.shared ?? false} class="h-4 w-4 rounded" />
                <span>Share on family display</span>
              </label>
              <button class={buttonClasses('primary', 'md')}>Add chore</button>
            </div>
          </form>
        {:else}
          <p class="mt-3 text-sm text-stone-600">Add a child account before assigning a chore.</p>
        {/if}
      </Disclosure>
    </div>

    <!-- Family chores overview -->
    <section class="mt-8" aria-labelledby="chores-heading">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="chores-heading" class="text-xl font-bold text-stone-950">Family chores</h2>
        <a href={resolve('/chores/week')} class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50">
          Open weekly board
          <Icon name="chevron-right" class="h-3.5 w-3.5" />
        </a>
      </div>

      {#if !hasChores}
        <EmptyState icon="check-circle" description="No chores yet. Enjoy your day!" compact class="mt-4" />
      {/if}

      {#each attention as scope (scope)}
        <section class="mt-6" aria-labelledby={`${scope}-heading`}>
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <div class="flex items-center gap-2">
              <h3 id={`${scope}-heading`} class="text-base font-bold text-stone-900">{sectionTitles[scope]}</h3>
              <Badge tone={scope === 'overdue' || scope === 'rework' ? 'danger' : scope === 'review' ? 'warning' : 'neutral'}>
                {data.sections[scope].total}
              </Badge>
            </div>
            {#if data.sections[scope].total > data.sections[scope].items.length}
              <a
                href={scope === 'review' ? resolve('/verify') : resolve(`/chores/history?scope=${scope}`)}
                class="text-sm font-semibold text-teal-800 hover:underline"
              >
                {sectionLinks[scope]} ({data.sections[scope].total})
              </a>
            {/if}
          </div>

          <div class="mt-3 grid gap-3 md:grid-cols-2">
            {#each data.sections[scope].items as chore (chore.id)}
              <article
                class={`rounded-2xl border border-stone-200/90 bg-white p-4 shadow-[var(--shadow-card)] ${chore.status === 'pending_verification' ? 'md:col-span-2' : ''}`}
              >
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div class="min-w-0 flex-1">
                    <h4 class="text-base font-bold text-stone-950">{chore.title}</h4>
                    {#if chore.description}
                      <p class="mt-1 text-sm text-stone-600">{chore.description}</p>
                    {/if}
                  </div>
                  {#if chore.rewardCents}
                    <Badge tone="parent">{money(chore.rewardCents)} reward</Badge>
                  {/if}
                </div>

                <div class="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600">
                  <p>
                    {chore.childName} · Due <time datetime={chore.dueDate}>{formatShortDate(chore.dueDate)}</time>{chore.rewardCents ? ` · ${money(chore.rewardCents)} reward` : ''}
                  </p>
                </div>

                <div class="mt-3">
                  {#if chore.status === 'todo'}
                    <Badge tone={chore.dueDate < data.today ? 'danger' : 'neutral'}>{chore.dueDate < data.today ? 'Overdue' : 'To do'}</Badge>
                  {:else if chore.status === 'pending_verification'}
                    <Badge tone="warning">Waiting for parent verification</Badge>
                  {:else if chore.status === 'needs_rework'}
                    <Badge tone="danger">Needs rework</Badge>
                    {#if chore.reworkReason}<p class="mt-1.5 text-sm text-stone-700">{chore.reworkReason}</p>{/if}
                  {:else}
                    <Badge tone="success">
                      {chore.rewardCents ? `Approved! You earned ${money(chore.rewardCents)}!` : 'Approved! Great work!'}
                    </Badge>
                  {/if}
                </div>

                {#if chore.status === 'pending_verification'}
                  <form method="POST" action="?/transition" class="mt-4 grid gap-3 border-t border-stone-200/80 pt-3.5 sm:grid-cols-[1fr_auto] sm:items-end">
                    <input type="hidden" name="id" value={chore.id} />
                    <label>
                      Rework reason <span class="font-normal text-stone-500">(required when returning work)</span>
                      <input
                        name="reason"
                        maxlength="1000"
                        defaultValue={form?.reworkError?.id === chore.id ? form.reworkError.reason : ''}
                        class="mt-1 block w-full rounded-xl border px-3 py-2"
                      />
                    </label>
                    <div class="flex flex-wrap gap-2">
                      <button name="action" value="verify" class={buttonClasses('primary', 'sm')}>Verify</button>
                      <button name="action" value="rework" class={buttonClasses('secondary', 'sm')}>Needs rework</button>
                    </div>
                  </form>
                {/if}
              </article>
            {/each}
          </div>
        </section>
      {/each}

      {#if data.sections.verified.total > 0}
        <section class="mt-6" aria-labelledby="verified-heading">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <div class="flex items-center gap-2">
              <h3 id="verified-heading" class="text-base font-bold text-stone-900">{sectionTitles.verified}</h3>
              <Badge tone="success">{data.sections.verified.total}</Badge>
            </div>
            <a href={resolve('/chores/history?scope=verified')} class="text-sm font-semibold text-teal-800 hover:underline">
              {sectionLinks.verified} ({data.sections.verified.total})
            </a>
          </div>
          <div class="mt-3 grid gap-3 md:grid-cols-2">
            {#each data.sections.verified.items as chore (chore.id)}
              <article class="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs">
                <h4 class="text-base font-bold text-stone-950">{chore.title}</h4>
                {#if chore.description}<p class="mt-1 text-sm text-stone-600">{chore.description}</p>{/if}
                <p class="mt-2 text-xs text-stone-600">
                  {chore.childName} · Due <time datetime={chore.dueDate}>{formatShortDate(chore.dueDate)}</time>{chore.rewardCents ? ` · ${money(chore.rewardCents)} reward` : ''}
                </p>
                <div class="mt-2.5">
                  <Badge tone="success">
                    {chore.rewardCents ? `Approved! You earned ${money(chore.rewardCents)}!` : 'Approved! Great work!'}
                  </Badge>
                </div>
              </article>
            {/each}
          </div>
        </section>
      {/if}
    </section>

    <footer class="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200/90 pt-5 text-sm">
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
{/if}
