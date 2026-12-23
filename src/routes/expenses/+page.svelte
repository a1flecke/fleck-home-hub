<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatDateRange, formatMediumDate } from '../../lib/dates/format';
  import Badge from '../../lib/ui/Badge.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import { buttonClasses, cardClasses, inputClasses, type BadgeTone } from '../../lib/ui/styles';
  import Disclosure from '../calendar/Disclosure.svelte';
  import PaymentForm from './PaymentForm.svelte';
  import PlanForm from './PlanForm.svelte';
  import ReversalForm from './ReversalForm.svelte';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();

  const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const dollars = (cents: number) => currency.format(cents / 100);
  const cadence = {
    once: 'One-off',
    weekly: 'Weekly',
    biweekly: 'Every two weeks',
    monthly: 'Monthly',
    yearly: 'Yearly'
  };
  const notices: Record<string, string> = {
    created: 'Expense added.',
    updated: 'Expense updated.',
    paused: 'Recurrence paused.',
    active: 'Recurrence resumed.',
    ended: 'Recurrence ended.',
    skipped: 'Occurrence skipped.',
    paid: 'Payment recorded.',
    reversed: 'Payment reversed.'
  };

  const action = (name: string) => '?/' + name + '&days=' + data.days + '&date=' + data.date;
  const addDraft = $derived(form?.operation === 'save' && !form.id ? form.raw : undefined);
  const remainingTotal = $derived(Math.max(0, data.plannedTotal - data.paidTotal));
  const paidPct = $derived(
    data.plannedTotal > 0 ? Math.min(100, Math.round((data.paidTotal / data.plannedTotal) * 100)) : 0
  );
  const overdueTotal = $derived(data.overdue.reduce((sum, item) => sum + item.amountCents, 0));
  const monthlyTotals = $derived({
    plannedCents: data.monthlySummary.reduce((sum, row) => sum + row.plannedCents, 0),
    paidCents: data.monthlySummary.reduce((sum, row) => sum + row.paidCents, 0),
    remainingCents: data.monthlySummary.reduce((sum, row) => sum + row.remainingCents, 0),
    count: data.monthlySummary.reduce((sum, row) => sum + row.count, 0)
  });

  type Occurrence = PageData['selected'][number];

  function billStatus(item: Occurrence): { label: string; tone: BadgeTone } {
    if (item.paid) return { label: 'Recorded paid', tone: 'success' };
    if (item.date < data.today) return { label: 'Overdue', tone: 'danger' };
    if (item.date === data.today) return { label: 'Due today', tone: 'warning' };
    return { label: 'Upcoming', tone: 'primary' };
  }

  function planStateBadge(state: PageData['plans'][number]['state']): { label: string; tone: BadgeTone } {
    if (state === 'active') return { label: 'Active', tone: 'success' };
    if (state === 'paused') return { label: 'Paused', tone: 'warning' };
    return { label: 'Ended', tone: 'neutral' };
  }

  function progressBarFill(pct: number): string {
    if (pct >= 100) return 'bg-emerald-600';
    return 'bg-teal-600';
  }
</script>

<svelte:head><title>Expenses · Fleck Home Hub</title></svelte:head>

{#snippet bill(item: Occurrence, isOverdueSection = false)}
  {@const paymentDraft =
    form?.operation === 'pay' && form.id === item.id && form.scheduledDate === item.date
      ? form.raw
      : undefined}
  {@const status = billStatus(item)}
  <article
    class={`${cardClasses('default', 'compact')} min-w-0 sm:p-5 ${isOverdueSection ? 'border-l-4 border-l-rose-500' : item.paid ? 'border-l-4 border-l-emerald-500' : ''}`}
  >
    <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="text-base font-semibold text-stone-950 sm:text-lg">{item.title}</h3>
          <Badge tone={status.tone}>{status.label}</Badge>
          {#if item.category}
            <Badge tone="neutral">{item.category}</Badge>
          {/if}
        </div>
        <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600">
          <span class="inline-flex items-center gap-1.5">
            <Icon name="calendar" class="h-3.5 w-3.5 shrink-0 text-stone-400" />
            <span>Due <time datetime={item.date} class="font-medium text-stone-800">{formatMediumDate(item.date)}</time></span>
          </span>
          {#if item.payee}
            <span aria-hidden="true" class="text-stone-300">·</span>
            <span class="text-stone-700">{item.payee}</span>
          {/if}
        </p>
      </div>
      <p class="shrink-0 text-lg font-bold tracking-tight text-stone-950 tabular-nums sm:text-xl">
        {dollars(item.amountCents)}
      </p>
    </div>

    {#if item.notes}
      <p class="mt-3 rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line text-stone-700">
        {item.notes}
      </p>
    {/if}

    {#if !item.paid || item.canSkip}
      <div class="mt-4 flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-stone-100 pt-3">
        {#if !item.paid}
          <Disclosure class="min-w-0 flex-1 basis-56" expanded={!!paymentDraft}>
            <summary class="min-h-9 rounded-lg px-2 py-1.5 text-sm font-semibold text-teal-800 hover:bg-teal-50/70">
              <span class="inline-flex items-center gap-1.5">
                <Icon name="check-circle" class="h-4 w-4 shrink-0" />
                Record paid
              </span>
            </summary>
            <PaymentForm
              action={action('pay')}
              id={item.id}
              date={item.date}
              initial={paymentDraft ?? {
                paidDate: data.today,
                amount: (item.amountCents / 100).toFixed(2),
                requestId: item.requestId
              }}
            />
          </Disclosure>
        {/if}
        {#if item.canSkip}
          <form method="POST" action={action('skip')} aria-label="Skip scheduled occurrence" class="shrink-0">
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="scheduledDate" value={item.date} />
            <button class={buttonClasses('ghost', 'sm')}>Skip this occurrence</button>
          </form>
        {/if}
      </div>
    {/if}
  </article>
{/snippet}

<main class="hub-page space-y-6 text-stone-900">
  <div>
    <a
      href={resolve('/dashboard')}
      class="inline-flex min-h-9 items-center gap-1.5 rounded-lg text-sm font-medium text-teal-800 transition-colors hover:text-teal-950"
    >
      <Icon name="arrow-left" class="h-4 w-4 shrink-0" />
      Back to home
    </a>

    <div class="mt-3">
      <PageHeader
        eyebrow="Household finances"
        title="Expenses"
        description="Track planned bills, record payments as they clear, and keep monthly household cash flow in view."
      >
        {#snippet actions()}
          {#if data.overdue.length > 0}
            <a
              href={resolve(`/expenses?date=${encodeURIComponent(data.date)}&days=${data.days}#overdue`)}
              class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-900 transition-colors hover:bg-rose-100"
            >
              <Icon name="alert-circle" class="h-3.5 w-3.5 shrink-0" />
              {data.overdue.length} overdue · {dollars(overdueTotal)}
            </a>
          {/if}
        {/snippet}
      </PageHeader>
    </div>
  </div>

  <!-- Date-range filter toolbar -->
  <section class={cardClasses('default', 'compact')}>
    <form
      method="GET"
      action={resolve('/expenses')}
      aria-label="Expense date range"
      class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
    >
      <label class="block min-w-0 sm:flex-1 sm:max-w-52">
        Start date
        <input
          name="date"
          type="date"
          required
          defaultValue={data.date}
          class={`mt-1.5 ${inputClasses()}`}
        />
      </label>
      <label class="block min-w-0 sm:w-40">
        Range
        <select name="days" class={`mt-1.5 ${inputClasses()}`}>
          <option value="30" selected={data.days === 30}>30 days</option>
          <option value="90" selected={data.days === 90}>90 days</option>
        </select>
      </label>
      <button class={`${buttonClasses('secondary', 'md')} w-full sm:w-auto`}>Show expenses</button>
      <p class="text-xs text-stone-500 sm:ml-auto sm:pb-3">
        Showing {formatDateRange(data.date, data.through)}
      </p>
    </form>
  </section>

  {#if form?.message}
    <Notice tone="alert">{form.message}</Notice>
  {/if}
  {#if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status">{notices[data.notice]}</Notice>
  {/if}

  <!-- Headline KPI summary tiles -->
  <div class="grid gap-3 sm:grid-cols-3">
    <div class="rounded-2xl border border-amber-200/80 bg-amber-50/75 p-4 sm:p-5">
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs font-semibold tracking-wide text-amber-900/90 uppercase">Planned</p>
        <Icon name="calendar" class="h-4 w-4 text-amber-700/80" />
      </div>
      <p class="mt-2 text-2xl font-bold tracking-tight text-stone-950 tabular-nums sm:text-[1.75rem]">
        {dollars(data.plannedTotal)}
      </p>
      <p class="mt-1 text-xs text-amber-950/75">Total planned for selected due dates</p>
    </div>

    <div class="rounded-2xl border border-teal-200/80 bg-teal-50/75 p-4 sm:p-5">
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs font-semibold tracking-wide text-teal-900/90 uppercase">Recorded paid</p>
        <Icon name="check-circle" class="h-4 w-4 text-teal-700/80" />
      </div>
      <p class="mt-2 text-2xl font-bold tracking-tight text-stone-950 tabular-nums sm:text-[1.75rem]">
        {dollars(data.paidTotal)}
      </p>
      <p class="mt-1 text-xs text-teal-950/75">Total recorded paid for selected due dates</p>
    </div>

    <div class="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-[var(--shadow-card)] sm:p-5">
      <div class="flex items-center justify-between gap-2">
        <p class="text-xs font-semibold tracking-wide text-stone-600 uppercase">Remaining</p>
        <span class="text-xs font-semibold text-teal-800 tabular-nums">
          {data.plannedTotal > 0 ? `${paidPct}% paid` : '—'}
        </span>
      </div>
      <p class="mt-2 text-2xl font-bold tracking-tight text-stone-950 tabular-nums sm:text-[1.75rem]">
        {dollars(remainingTotal)}
      </p>
      <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80" aria-hidden="true">
        <div
          class={`h-full rounded-full transition-all duration-300 ${progressBarFill(paidPct)}`}
          style={`width: ${paidPct}%`}
        ></div>
      </div>
    </div>
  </div>

  <!-- Category breakdown & Monthly cash-flow summary -->
  {#if data.categoryBreakdown.length || data.monthlySummary.length}
    <div class="grid gap-4 md:grid-cols-2">
      <section aria-labelledby="category-breakdown" class={`${cardClasses('default', 'compact')} min-w-0 sm:p-5`}>
        <div class="flex items-baseline justify-between gap-2">
          <h2 id="category-breakdown" class="text-base font-bold text-stone-950 sm:text-lg">By category</h2>
          <span class="text-xs text-stone-500">
            {data.categoryBreakdown.length} {data.categoryBreakdown.length === 1 ? 'category' : 'categories'}
          </span>
        </div>
        <ul class="mt-4 space-y-3.5">
          {#each data.categoryBreakdown as row (row.category)}
            {@const pct =
              row.plannedCents > 0
                ? Math.min(100, Math.round((row.paidCents / row.plannedCents) * 100))
                : 100}
            <li class="min-w-0">
              <div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm">
                <span class="truncate font-semibold text-stone-900">
                  {row.category} ({row.count})
                </span>
                <span class="shrink-0 text-xs font-medium text-stone-700 tabular-nums">
                  {dollars(row.paidCents)} / {dollars(row.plannedCents)}
                </span>
              </div>
              <div class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-200/75" aria-hidden="true">
                <div
                  class={`h-full rounded-full transition-all duration-300 ${progressBarFill(pct)}`}
                  style={`width: ${pct}%`}
                ></div>
              </div>
              <div class="mt-1 flex items-center justify-between gap-2 text-xs text-stone-500 tabular-nums">
                <span>
                  {#if row.remainingCents > 0}
                    {dollars(row.remainingCents)} remaining
                  {:else}
                    Paid in full
                  {/if}
                </span>
                <span>{pct}%</span>
              </div>
            </li>
          {/each}
        </ul>
      </section>

      <section aria-labelledby="monthly-summary" class={`${cardClasses('default', 'compact')} min-w-0 sm:p-5`}>
        <div class="flex items-baseline justify-between gap-2">
          <h2 id="monthly-summary" class="text-base font-bold text-stone-950 sm:text-lg">Monthly cash-flow summary</h2>
          <span class="text-xs text-stone-500">
            {data.monthlySummary.length} {data.monthlySummary.length === 1 ? 'month' : 'months'}
          </span>
        </div>
        <ul class="mt-4 divide-y divide-stone-100">
          {#each data.monthlySummary as row (row.month)}
            {@const pct =
              row.plannedCents > 0
                ? Math.min(100, Math.round((row.paidCents / row.plannedCents) * 100))
                : 100}
            <li class="py-3 first:pt-0 last:pb-0">
              <div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm">
                <span class="font-semibold text-stone-900">
                  {row.label} ({row.count} {row.count === 1 ? 'bill' : 'bills'})
                </span>
                <span class="shrink-0 font-semibold text-stone-900 tabular-nums">
                  {dollars(row.plannedCents)} planned
                </span>
              </div>
              <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/75" aria-hidden="true">
                <div
                  class={`h-full rounded-full transition-all duration-300 ${progressBarFill(pct)}`}
                  style={`width: ${pct}%`}
                ></div>
              </div>
              <div class="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs text-stone-600 tabular-nums">
                <span>Recorded paid: <strong class="font-semibold text-teal-800">{dollars(row.paidCents)}</strong></span>
                <span>Remaining: <strong class="font-semibold text-stone-800">{dollars(row.remainingCents)}</strong></span>
              </div>
            </li>
          {/each}
        </ul>
        {#if data.monthlySummary.length > 1}
          <div class="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-stone-200/90 pt-3 text-xs tabular-nums">
            <span class="font-semibold text-stone-700 uppercase tracking-wide">
              Window total ({monthlyTotals.count} {monthlyTotals.count === 1 ? 'bill' : 'bills'})
            </span>
            <span class="font-semibold text-stone-900">
              {dollars(monthlyTotals.plannedCents)} planned · {dollars(monthlyTotals.paidCents)} paid · {dollars(monthlyTotals.remainingCents)} left
            </span>
          </div>
        {/if}
      </section>
    </div>
  {/if}

  <!-- Add expense disclosure -->
  <Disclosure class={cardClasses('default', 'compact')} expanded={!!addDraft}>
    <summary class="min-h-10 rounded-lg px-1 py-1 text-base font-semibold text-teal-800">
      <span class="inline-flex items-center gap-2">
        <span class="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700" aria-hidden="true">
          <Icon name="plus" class="h-4 w-4" />
        </span>
        Add expense
      </span>
    </summary>
    <PlanForm action={action('save')} label="Add expense" initial={addDraft ?? { dueDate: data.date }} />
  </Disclosure>

  <!-- Upcoming / scheduled expenses -->
  <section aria-labelledby="upcoming" class="space-y-3">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 id="upcoming" class="text-xl font-bold text-stone-950">
          {data.date < data.today ? 'Scheduled expenses' : 'Upcoming expenses'}
        </h2>
        <p class="mt-0.5 text-sm text-stone-600">{formatDateRange(data.date, data.through)}</p>
      </div>
      {#if data.selected.length > 0}
        <Badge tone="neutral">{data.selected.length} {data.selected.length === 1 ? 'bill' : 'bills'}</Badge>
      {/if}
    </div>
    <div class="grid gap-3">
      {#each data.selected as item (item.id + '/' + item.date)}
        {@render bill(item, false)}
      {:else}
        <EmptyState compact icon="calendar" description="No expenses scheduled in this range." />
      {/each}
    </div>
  </section>

  <!-- Overdue expenses -->
  <section id="overdue" aria-labelledby="overdue-heading" class="space-y-3">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 id="overdue-heading" class="text-xl font-bold text-stone-950">Overdue expenses</h2>
        <p class="mt-0.5 text-sm text-stone-600">{formatDateRange(data.overdueFrom, data.overdueThrough)}</p>
      </div>
      {#if data.overdue.length > 0}
        <Badge tone="danger">{data.overdue.length} overdue · {dollars(overdueTotal)}</Badge>
      {/if}
    </div>
    <div class="grid gap-3">
      {#each data.overdue as item (item.id + '/' + item.date)}
        {@render bill(item, true)}
      {:else}
        <EmptyState compact icon="check-circle" description="No unpaid expenses due in this period." />
      {/each}
    </div>
  </section>

  <!-- Payment history -->
  <section aria-labelledby="history" class="space-y-3">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 id="history" class="text-xl font-bold text-stone-950">Payment history</h2>
        <p class="mt-0.5 text-sm text-stone-600">Payments for due dates in the periods shown above.</p>
      </div>
      {#if data.history.length > 0}
        <Badge tone="neutral">{data.history.length} {data.history.length === 1 ? 'entry' : 'entries'}</Badge>
      {/if}
    </div>
    <div class="grid gap-3">
      {#each data.history as item (item.id)}
        {@const reversal = form?.operation === 'reverse' && form.id === item.id ? form.raw : undefined}
        {@const replaceExpanded =
          form?.operation === 'pay' &&
          form.id === item.expenseId &&
          form.scheduledDate === item.scheduledDate}
        <article class={`${cardClasses('default', 'compact')} min-w-0 sm:p-5`}>
          <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-base font-semibold text-stone-950 sm:text-lg">{item.plannedTitle}</h3>
                <Badge tone={item.reversedAt ? 'danger' : 'success'}>
                  {item.reversedAt ? 'Reversed' : 'Recorded paid'}
                </Badge>
              </div>
              <p class="mt-1.5 text-sm text-stone-700">
                Paid on <time datetime={item.paidDate} class="font-medium text-stone-900">{formatMediumDate(item.paidDate)}</time>
                <span aria-hidden="true" class="mx-1.5 text-stone-300">·</span>
                Scheduled for <time datetime={item.scheduledDate}>{formatMediumDate(item.scheduledDate)}</time>
                <span aria-hidden="true" class="mx-1.5 text-stone-300">·</span>
                <span class="tabular-nums">Planned {dollars(item.plannedAmountCents)}</span>
              </p>
            </div>
            <p
              class={`shrink-0 text-lg font-bold tracking-tight tabular-nums sm:text-xl ${item.reversedAt ? 'text-stone-400 line-through' : 'text-stone-950'}`}
            >
              {dollars(item.amountCents)}
            </p>
          </div>

          {#if item.note}
            <p class="mt-3 rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line text-stone-700">
              {item.note}
            </p>
          {/if}

          {#if item.reversedAt}
            <p class="mt-3 rounded-xl border border-rose-200/70 bg-rose-50/70 px-3.5 py-2.5 text-sm whitespace-pre-line text-rose-950">
              Reason: {item.reversalReason}
            </p>
            {#if item.canReplace}
              <Disclosure class="mt-3 border-t border-stone-100 pt-3" expanded={replaceExpanded}>
                <summary class="min-h-9 rounded-lg px-2 py-1.5 text-sm font-semibold text-teal-800 hover:bg-teal-50/70">
                  <span class="inline-flex items-center gap-1.5">
                    <Icon name="check-circle" class="h-4 w-4 shrink-0" />
                    Record corrected payment
                  </span>
                </summary>
                <PaymentForm
                  action={action('pay')}
                  id={item.expenseId}
                  date={item.scheduledDate}
                  initial={replaceExpanded
                    ? form.raw
                    : {
                        paidDate: data.today,
                        amount: (item.plannedAmountCents / 100).toFixed(2),
                        requestId: item.requestId
                      }}
                />
              </Disclosure>
            {/if}
          {:else}
            <Disclosure class="mt-3 border-t border-stone-100 pt-3" expanded={!!reversal}>
              <summary class="min-h-9 rounded-lg px-2 py-1.5 text-sm font-semibold text-stone-700 hover:bg-stone-100 hover:text-rose-800">
                Reverse payment
              </summary>
              <ReversalForm action={action('reverse')} id={item.id} initial={reversal?.reason ?? ''} />
            </Disclosure>
          {/if}
        </article>
      {:else}
        <EmptyState compact icon="wallet" description="No recorded payments for these due dates." />
      {/each}
    </div>
  </section>

  <!-- Expense plans -->
  <section aria-labelledby="plans" class="space-y-3">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 id="plans" class="text-xl font-bold text-stone-950">Expense plans</h2>
        <p class="mt-0.5 text-sm text-stone-600">Manage one-off and recurring household bill definitions.</p>
      </div>
      {#if data.plans.length > 0}
        <Badge tone="neutral">{data.plans.length} {data.plans.length === 1 ? 'plan' : 'plans'}</Badge>
      {/if}
    </div>
    <div class="grid gap-3">
      {#each data.plans as plan (plan.id)}
        {@const draft = form?.operation === 'save' && form.id === plan.id ? form.raw : undefined}
        {@const stateBadge = planStateBadge(plan.state)}
        <article
          class={`${cardClasses('default', 'compact')} min-w-0 sm:p-5 ${plan.state === 'ended' ? 'bg-stone-50/75 opacity-85' : ''}`}
        >
          <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-base font-semibold text-stone-950 sm:text-lg">{plan.title}</h3>
                <Badge tone={stateBadge.tone}>{stateBadge.label}</Badge>
                <Badge tone="neutral">{cadence[plan.cadence]}</Badge>
              </div>
              <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600">
                {#if plan.payee}
                  <span>{plan.payee}</span>
                {/if}
                {#if plan.payee && plan.category}
                  <span aria-hidden="true" class="text-stone-300">·</span>
                {/if}
                {#if plan.category}
                  <span>{plan.category}</span>
                {/if}
                {#if !plan.payee && !plan.category}
                  <span>Started <time datetime={plan.dueDate}>{formatMediumDate(plan.dueDate)}</time></span>
                {/if}
              </p>
            </div>
            <p class="shrink-0 text-lg font-bold tracking-tight text-stone-950 tabular-nums sm:text-xl">
              {dollars(plan.amountCents)}
            </p>
          </div>

          {#if plan.state !== 'ended'}
            <div class="mt-4 space-y-2 border-t border-stone-100 pt-3">
              <Disclosure expanded={!!draft}>
                <summary class="min-h-9 rounded-lg px-2 py-1.5 text-sm font-semibold text-teal-800 hover:bg-teal-50/70">
                  <span class="inline-flex items-center gap-1.5">
                    <Icon name="edit" class="h-4 w-4 shrink-0" />
                    Edit expense
                  </span>
                </summary>
                <p class="mt-2 px-1 text-sm text-stone-600">
                  {plan.cadence === 'once'
                    ? 'Changes update this one-off expense.'
                    : 'Description and amount changes apply to future due dates.'}
                </p>
                <PlanForm
                  action={action('save')}
                  label={'Edit ' + plan.title}
                  id={plan.id}
                  fixedCadence
                  fixedDate={plan.cadence !== 'once' || !!plan.hasPaymentHistory}
                  initial={draft
                    ? {
                        ...draft,
                        dueDate:
                          plan.cadence !== 'once' || plan.hasPaymentHistory
                            ? plan.dueDate
                            : draft.dueDate
                      }
                    : { ...plan, amount: (plan.amountCents / 100).toFixed(2) }}
                />
              </Disclosure>

              {#if plan.cadence !== 'once'}
                <div class="flex flex-wrap items-start gap-2 pt-1">
                  <form method="POST" action={action('state')} aria-label="Change recurrence status">
                    <input type="hidden" name="id" value={plan.id} />
                    <button
                      name="state"
                      value={plan.state === 'paused' ? 'active' : 'paused'}
                      class={buttonClasses('ghost', 'sm')}
                    >
                      <Icon name={plan.state === 'paused' ? 'play' : 'pause'} class="h-3.5 w-3.5 shrink-0" />
                      {plan.state === 'paused' ? 'Resume recurrence' : 'Pause recurrence'}
                    </button>
                  </form>

                  <Disclosure class="min-w-0">
                    <summary class="min-h-9 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-rose-50 hover:text-rose-800">
                      End recurrence
                    </summary>
                    <form
                      method="POST"
                      action={action('state')}
                      aria-label="End recurring plan"
                      class="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-rose-50/70 px-3.5 py-3"
                    >
                      <input type="hidden" name="id" value={plan.id} />
                      <p class="text-xs text-rose-950">Past payment history stays intact.</p>
                      <button name="state" value="ended" class={buttonClasses('danger', 'sm')}>
                        Confirm end
                      </button>
                    </form>
                  </Disclosure>
                </div>
              {/if}
            </div>
          {/if}
        </article>
      {:else}
        <EmptyState compact icon="repeat" description="Add an expense to start planning household bills." />
      {/each}
    </div>
  </section>
</main>
