<script lang="ts">
  import { recipeAttribution } from '../../lib/meals/recipe-link';
  import RecipeCredit from '../../lib/meals/RecipeCredit.svelte';
  import RecipeDetails from '../../lib/meals/RecipeDetails.svelte';
  import { resolve } from '$app/paths';
  import Disclosure from '../calendar/Disclosure.svelte';
  import { viewHeading } from '../../lib/calendar/navigation';
  import { addCalendarDays } from '../../lib/calendar/dates';
  import { formatShortDate } from '../../lib/dates/format';
  import { eventTimeLabel, groupByDate, sortOccurrences } from '../../lib/calendar/presentation';
  import GettingReady from './GettingReady.svelte';
  import KidDay from './KidDay.svelte';
  import type { PageData } from './$types';
  type PayoutError = { child: string; amount: string; date: string; note: string; requestId: string };
  type FormResult = { ok?: boolean; message: string; createError?: { title: string; description: string; assignee: string; dueDate: string; reward: string; shared?: boolean }; correctionError?: { id: string; reason: string }; payoutError?: PayoutError; reworkError?: { id: string; reason: string } };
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
  let upcomingGroups = $derived(groupByDate(data.today, addCalendarDays(data.today, 6), visibleUpcoming).filter(group => group.events.length));
  let firstHiddenDate = $derived(upcoming[upcomingPreviewLimit]?.date ?? data.today);
  let balances = $derived.by(() => {
    let values = $state(data.balances.map(balance => {
      const rejected = form?.payoutError?.child === balance.id ? form.payoutError : undefined;
      return { ...balance, payouts: balance.payouts.map(payment => ({ ...payment, correctionInput: form?.correctionError?.id === payment.id ? form.correctionError.reason : '' })), paymentAmount: rejected ? rejected.amount : balance.paymentAmount, paymentDate: rejected?.date ?? balance.paymentDate, paymentNote: rejected?.note ?? '', requestId: rejected?.requestId ?? balance.requestId };
    }));
    return values;
  });
  const attentionScopes = ['review', 'overdue', 'today', 'upcoming', 'later', 'rework'] as const;
  const sectionTitles = { review: 'Waiting for review', overdue: 'Overdue', today: 'Due today', upcoming: 'Coming up', later: 'Later', rework: 'Needs rework', verified: 'Recently completed' } as const;
  const sectionLinks = { review: 'View all waiting for review', overdue: 'View all overdue chores', today: 'View all chores due today', upcoming: 'View all upcoming chores', later: 'View all later chores', rework: 'View all chores needing rework', verified: 'View all completed chores' } as const;
  let attention = $derived(attentionScopes.filter(scope => data.sections[scope].total > 0));
  let hasChores = $derived(attention.length > 0 || data.sections.verified.total > 0);
  let pendingTotal = $derived(data.counts.review);
  let pendingCents = $derived(data.pendingRewards);
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const todayLabel = () => new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${data.today}T00:00:00.000Z`));
</script>
<svelte:head><title>My day · Fleck Home Hub</title></svelte:head>
{#if data.role === 'kid'}
  <KidDay {data} {form} />
{:else}
<main class="mx-auto max-w-5xl px-5 py-8 text-stone-900">
  <header class="flex flex-wrap items-end justify-between gap-4">
    <div>
      <p class="text-sm font-semibold uppercase tracking-wide text-teal-800">{todayLabel()}</p>
      <h1 class="mt-1 text-3xl font-bold">{data.role === 'parent' ? `Hello, ${data.name}` : `${data.name}'s My Day`}</h1>
      <p class="mt-1 text-stone-700">{data.role === 'parent' ? 'Parent dashboard' : 'Your day'}</p>
    </div>
    <nav aria-label="Chore shortcuts" class="flex flex-wrap gap-2 text-sm">
      {#if data.role === 'parent'}
        <a href={resolve('/verify')} class="rounded-xl border border-teal-700 px-3 py-2 font-semibold text-teal-800">Review chores{pendingTotal ? ` (${pendingTotal})` : ''}</a>
        <a href={resolve('/chores/series')} class="rounded-xl border border-stone-300 bg-white px-3 py-2 font-semibold text-teal-800">Recurring chores{data.activeSeries ? ` (${data.activeSeries})` : ''}</a>
      {/if}
      <a href={resolve('/chores/history?scope=verified')} class="rounded-xl border border-stone-300 bg-white px-3 py-2 font-semibold text-teal-800">{data.role === 'parent' ? 'Chore history' : 'My chore history'}</a>
    </nav>
  </header>
  {#if data.onboardingPending}
    <section aria-label="Family setup" class="mt-5 rounded-2xl bg-teal-50 p-5">
      <h2 class="text-lg font-bold">Make yourself at home</h2>
      <p class="mt-1">Your setup progress is saved. You can use the dashboard at any time.</p>
      <a class="mt-2 inline-block font-semibold text-teal-800 underline" href={resolve('/onboarding')}>Continue family setup</a>
    </section>
  {:else if data.showWelcome}
    <section aria-label="Welcome home" class="mt-5 rounded-2xl bg-teal-50 p-5">
      <h2 class="text-lg font-bold">Welcome home!</h2>
      <p class="mt-1">Your family’s hub is ready. Use the links above to plan your day, or start with a chore below.</p>
    </section>
  {/if}
  {#if pendingTotal}
    <section aria-label="Review status" class="mt-5 rounded-2xl bg-amber-50 p-5">
      <h2 class="text-xl font-bold">{data.role === 'parent' ? 'Chores waiting for you' : 'Waiting for a parent'}</h2>
      {#if data.role === 'parent'}
        <p class="mt-2"><a href={resolve('/verify')} class="font-semibold text-teal-800 underline">{pendingTotal} {pendingTotal === 1 ? 'submission is' : 'submissions are'} waiting for review · {money(pendingCents)} in pending rewards.</a></p>
        <p class="mt-1 text-sm">Pending rewards are not earned until you verify them.</p>
      {:else}
        <p class="mt-2"><a href={resolve('/chores/history?scope=review')} class="font-semibold text-teal-800 underline">{pendingTotal} {pendingTotal === 1 ? 'chore is' : 'chores are'} waiting for a parent to check.</a></p>
      {/if}
    </section>
  {/if}
  {#if data.notice === 'created'}<p role="status" class="mt-4 rounded-xl bg-teal-50 p-4 text-teal-900">Chore added.</p>{/if}
  {#if form?.message}<p role={form.ok ? 'status' : 'alert'} class={form.ok ? 'mt-4 rounded-xl bg-teal-50 p-4 text-teal-900' : 'mt-4 rounded-xl bg-rose-50 p-4'}>{form.message}</p>{/if}
  <GettingReady preparations={data.preparations} />

  <div class="mt-6 grid gap-5 md:grid-cols-2">
    <section aria-labelledby="coming-up-heading" class="rounded-2xl bg-white p-5 shadow-sm">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="coming-up-heading" class="text-xl font-bold">Coming up</h2>
        <a href={resolve(`/calendar?date=${data.today}&view=week`)} class="text-sm font-semibold text-teal-700 underline">View calendar</a>
      </div>
      {#if !data.upcomingEvents.length}
        <p class="mt-3 text-stone-700">Nothing coming up in the next seven days.</p>
      {:else}
        {#each upcomingGroups as group (group.date)}
          <div class="mt-3">
            <h3 class="text-sm font-semibold text-stone-700">{viewHeading(group.date, 'day')}</h3>
            <ul class="mt-1 space-y-1">
              {#each group.events as event (event.id)}
                <li><a href={resolve(`/calendar?date=${group.date}&view=day`)} class="text-teal-800 underline"><span class="font-semibold">{eventTimeLabel(event)}</span> {event.title}</a></li>
              {/each}
            </ul>
          </div>
        {/each}
        {#if hiddenUpcoming > 0}<p class="mt-3 text-sm"><a href={resolve(`/calendar?date=${firstHiddenDate}&view=day`)} class="font-semibold text-teal-700 underline">+{hiddenUpcoming} more</a></p>{/if}
      {/if}
      {#if data.role === 'parent'}<a href={resolve(`/calendar?date=${data.today}&view=day`)} class="mt-3 inline-block py-1 text-sm font-semibold text-teal-700 underline">Add an event</a>{/if}
    </section>

    {#if data.role === 'parent' && data.expenseSummary}
      {@const bills = data.expenseSummary}
      <section aria-labelledby="bills-heading" class="rounded-2xl bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="bills-heading" class="text-xl font-bold">Bills due soon</h2>
          <a href={resolve('/expenses')} class="text-sm font-semibold text-teal-700 underline">View all expenses</a>
        </div>
        {#if bills.overdueCount === 0 && bills.upcomingCount === 0}
          <p class="mt-3 text-stone-700">No unpaid bills due in the next seven days.</p>
        {:else}
          <div class="mt-3 flex flex-wrap gap-2 text-sm">
            {#if bills.overdueCount > 0}
              <span class="rounded-full bg-rose-100 px-3 py-1 font-semibold text-rose-900">{bills.overdueCount} overdue · {money(bills.overdueCents)}</span>
            {/if}
            {#if bills.upcomingCount > 0}
              <span class="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-950">{bills.upcomingCount} due this week · {money(bills.upcomingCents)}</span>
            {/if}
          </div>
          <ul class="mt-3 divide-y divide-stone-200">
            {#each bills.items as item (`${item.id}/${item.date}`)}
              <li class="flex items-baseline justify-between gap-3 py-2 text-sm">
                <div>
                  <p class="font-semibold">{item.title}</p>
                  <p class={item.overdue ? 'text-rose-800' : 'text-stone-600'}>{item.overdue ? 'Overdue' : 'Due'} {item.date}</p>
                </div>
                <p class="font-semibold tabular-nums">{money(item.amountCents)}</p>
              </li>
            {/each}
          </ul>
          {#if bills.overdueCount + bills.upcomingCount > bills.items.length}
            <p class="mt-2 text-sm text-stone-700">+{bills.overdueCount + bills.upcomingCount - bills.items.length} more on the expenses page.</p>
          {/if}
        {/if}
      </section>
    {/if}

    {#if data.role === 'parent'}
      <section aria-label="Tonight's meal" class="rounded-2xl bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-xl font-bold">Tonight's meal</h2>
          <a href={resolve(`/meals?date=${data.today}`)} class="text-sm font-semibold text-teal-700 underline">Open today in the planner</a>
        </div>
        {#each data.meals as meal (meal.id)}
          {@const attribution = recipeAttribution(meal.source, meal.recipeUrl)}
          <article class="mt-3"><h3 class="font-bold">{meal.title}</h3>{#if meal.time}<p class="text-sm">{meal.time}</p>{/if}{#if meal.servings}<p class="text-sm">Serves {meal.servings}</p>{/if}<RecipeCredit source={meal.source} recipeUrl={meal.recipeUrl} /><RecipeDetails details={meal.recipeDetails} />{#if meal.ingredients}{#if attribution?.verifiedSource}<p class="mt-2 text-sm font-semibold">Family-entered ingredients</p>{/if}<p class="mt-1 whitespace-pre-line text-sm">{meal.ingredients}</p>{/if}</article>
        {:else}<p class="mt-3 text-stone-700">No meals planned for today.</p>{/each}
        <div class="mt-3 flex flex-wrap gap-x-4 text-sm">
          <a href={resolve(`/meals/shop?week=${data.today}`)} class="inline-block py-1 font-semibold text-teal-700 underline">Shop this week</a>
          <a href={resolve('/meals/again')} class="inline-block py-1 font-semibold text-teal-700 underline">Plan a favorite again</a>
        </div>
      </section>

      <section aria-label="Next seven dinners" class="rounded-2xl bg-white p-5 shadow-sm">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-xl font-bold">Next seven dinners</h2>
          <a href={resolve('/meals')} class="text-sm font-semibold text-teal-700 underline">Open the weekly planner</a>
        </div>
        <p class="mt-1 text-sm text-stone-700">Today through {data.dinnerEnd}. {data.missingDinnerDays.length ? `${data.missingDinnerDays.length} ${data.missingDinnerDays.length === 1 ? 'night still needs' : 'nights still need'} a plan.` : 'Every night has a plan.'}</p>
        <ul class="mt-3 divide-y divide-stone-200 text-sm">
          {#each data.dinnerDays as day (day.date)}
            <li class="flex flex-wrap items-baseline justify-between gap-2 py-2">
              <div>
                <h3 class="font-semibold">{day.label} · {day.date}{#if day.isToday} · Today{/if}</h3>
                {#if day.meals.length}
                  <p class="text-stone-700">{day.meals.map(meal => meal.time ? `${meal.title} (${meal.time})` : meal.title).join(', ')}</p>
                {:else}
                  <p class="text-stone-500">No dinner planned.</p>
                {/if}
              </div>
              {#if day.meals.length}
                <a href={resolve(`/meals?date=${day.date}`)} aria-label={`Open meals for ${day.date}`} class="font-semibold text-teal-700 underline">Open day</a>
              {:else}
                <a href={resolve(`/meals?date=${day.date}&plan=1#add-meal`)} aria-label={`Plan dinner for ${day.date}`} class="font-semibold text-teal-700 underline">Plan dinner</a>
              {/if}
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>
  {#if data.balances.length}
    <section class="mt-6 rounded-2xl bg-amber-50 p-5"><h2 class="text-xl font-bold">Earnings</h2>
      {#if data.payday}<p class="mt-2">Next payday: {data.payday.next}</p>{/if}
      {#each balances as balance (balance.id)}<article aria-label={`Earnings for ${balance.name}`} class="mt-4"><h3 class="font-bold">{balance.name}</h3><p>Waiting for verification: {money(balance.pendingCents)}</p><p>Verified earnings owed: {money(balance.owed)}</p><p>Paid so far: {money(balance.paid)}</p><p>Total verified earnings: {money(balance.earned)}</p>
        {#if data.role === 'parent' && (balance.owed > 0 || form?.payoutError?.child === balance.id)}
          <Disclosure class="mt-3" expanded={form?.payoutError?.child === balance.id}><summary class="cursor-pointer font-semibold">Record a payment</summary><p class="mt-2 text-sm">Record money you have already paid; this does not transfer money.</p>
            <form method="POST" action="?/payout" class="mt-3 grid gap-3"><input type="hidden" name="child" value={balance.id} /><input type="hidden" name="requestId" value={balance.requestId} />
              <label>Payment amount<input name="amount" type="number" min="0.01" max={(balance.owed / 100).toFixed(2)} step="0.01" required defaultValue={balance.paymentAmount} class="mt-1 block w-full rounded-lg border p-3" /></label>
              <label>Payment date<input name="date" type="date" bind:value={balance.paymentDate} max={data.today} required class="mt-1 block w-full rounded-lg border p-3" /></label>
              <label>Payment note<input name="note" maxlength="1000" defaultValue={balance.paymentNote} class="mt-1 block w-full rounded-lg border p-3" /></label>
              <button disabled={balance.owed <= 0} class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white disabled:opacity-50">Record payment</button>
            </form>
          </Disclosure>
        {/if}
        {#if balance.payouts.length}<div class="mt-3"><h4 class="font-semibold">Recent payments</h4>{#each balance.payouts as payment (payment.id)}<div class="mt-2"><p>{payment.paidDate} · {money(payment.amountCents)}{payment.reversalReason ? ' · Corrected' : ''}</p>{#if payment.note}<p>{payment.note}</p>{/if}{#if payment.reversalReason}<p>Correction: {payment.reversalReason}</p>{:else if data.role === 'parent'}<Disclosure expanded={form?.correctionError?.id === payment.id}><summary class="cursor-pointer">Correct this payment</summary><p class="mt-2 text-sm">This reverses the whole record and restores the amount owed; it does not transfer money.</p><form method="POST" action="?/reversePayout" class="mt-2 grid gap-2"><input type="hidden" name="id" value={payment.id} /><label>Correction reason<input name="reason" required maxlength="1000" defaultValue={payment.correctionInput} class="mt-1 block w-full rounded-lg border p-3" /></label><button class="rounded-xl border border-teal-700 px-4 py-3">Record correction</button></form></Disclosure>{/if}</div>{/each}</div>{/if}
        <p class="mt-3"><a href={resolve('/earnings/[childId]', { childId: balance.id })} class="text-teal-800 underline">{balance.payoutCount === 0 ? 'Payment history' : `View all ${balance.payoutCount} payments`}</a></p>
      </article>{/each}
    </section>
  {/if}
  {#if data.role === 'parent'}
    <Disclosure class="mt-6 rounded-2xl bg-white p-5 shadow-sm" expanded={!!createError}><summary class="cursor-pointer text-xl font-bold">Add a chore</summary>
      {#if data.children.length}
        <form method="POST" action="?/create" class="mt-4 grid gap-3">
          <label>Chore title<input name="title" required maxlength="120" defaultValue={createTitle} class="mt-1 w-full rounded-lg border p-3" /></label>
          <label>Description (optional)<textarea name="description" maxlength="1000" bind:value={createDescription} class="mt-1 w-full rounded-lg border p-3"></textarea></label>
          <label>Assigned child<select name="assignee" class="mt-1 w-full rounded-lg border p-3">{#each data.children as child (child.id)}<option value={child.id} selected={child.id === createError?.assignee}>{child.name}</option>{/each}</select></label>
          <label>Due date<input name="dueDate" type="date" required bind:value={createDueDate} class="mt-1 w-full rounded-lg border p-3" /></label>
          <label>Reward in dollars<input name="reward" type="number" min="0" max="1000000" step="0.01" defaultValue={createReward} class="mt-1 w-full rounded-lg border p-3" /></label>
          <label class="flex items-center gap-3"><input type="checkbox" name="shared" value="yes" defaultChecked={createError?.shared ?? false} class="h-5 w-5" />Share on family display</label>
          <button class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">Add chore</button>
        </form>
      {:else}<p class="mt-3">Add a child account before assigning a chore.</p>{/if}
    </Disclosure>
  {/if}
  <section class="mt-6" aria-labelledby="chores-heading"><h2 id="chores-heading" class="text-xl font-bold">{data.role === 'parent' ? 'Family chores' : 'My chores'}</h2>
    {#if !hasChores}<p class="mt-3 rounded-2xl bg-white p-5">No chores yet. Enjoy your day!</p>{/if}
    {#each attention as scope (scope)}
      <section class="mt-6" aria-labelledby={`${scope}-heading`}>
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={`${scope}-heading`} class="text-lg font-bold">{sectionTitles[scope]}</h3>
          {#if data.sections[scope].total > data.sections[scope].items.length}<a href={scope === 'review' && data.role === 'parent' ? resolve('/verify') : resolve(`/chores/history?scope=${scope}`)} class="text-teal-800 underline">{sectionLinks[scope]} ({data.sections[scope].total})</a>{/if}
        </div>
        {#each data.sections[scope].items as chore (chore.id)}
          <article class="mt-4 rounded-2xl bg-white p-5 shadow-sm">
            <h4 class="text-lg font-bold">{chore.title}</h4>
            {#if chore.description}<p class="mt-1">{chore.description}</p>{/if}
            <p class="mt-2 text-sm">{data.role === 'parent' ? `${chore.childName} · ` : ''}Due <time datetime={chore.dueDate}>{formatShortDate(chore.dueDate)}</time> {chore.rewardCents ? `· ${money(chore.rewardCents)} reward` : ''}</p>
            {#if chore.status === 'todo'}<p class="mt-3 font-semibold">{chore.dueDate < data.today ? 'Overdue' : 'To do'}</p>
            {:else if chore.status === 'pending_verification'}<p class="mt-3 font-semibold">Waiting for parent verification</p>
            {:else if chore.status === 'needs_rework'}<p class="mt-3 font-semibold">Needs rework</p>{#if chore.reworkReason}<p>{chore.reworkReason}</p>{/if}
            {:else}<p class="mt-3 font-semibold">{chore.rewardCents ? `Approved! You earned ${money(chore.rewardCents)}!` : 'Approved! Great work!'}</p>{/if}
            {#if data.role === 'parent' && chore.status === 'pending_verification'}
              <form method="POST" action="?/transition" class="mt-4 grid gap-3"><input type="hidden" name="id" value={chore.id} /><label>Rework reason <span class="text-sm">(required when returning work)</span><input name="reason" maxlength="1000" defaultValue={form?.reworkError?.id === chore.id ? form.reworkError.reason : ''} class="mt-1 w-full rounded-lg border p-3" /></label><div class="flex flex-wrap gap-3"><button name="action" value="verify" class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">Verify</button><button name="action" value="rework" class="rounded-xl border border-teal-700 px-4 py-3">Needs rework</button></div></form>
            {/if}
          </article>
        {/each}
      </section>
    {/each}
    {#if data.sections.verified.total > 0}
      <section class="mt-6" aria-labelledby="verified-heading">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="verified-heading" class="text-lg font-bold">{sectionTitles.verified}</h3>
          <a href={resolve('/chores/history?scope=verified')} class="text-teal-800 underline">{sectionLinks.verified} ({data.sections.verified.total})</a>
        </div>
        {#each data.sections.verified.items as chore (chore.id)}
          <article class="mt-4 rounded-2xl bg-white p-5 shadow-sm">
            <h4 class="text-lg font-bold">{chore.title}</h4>
            {#if chore.description}<p class="mt-1">{chore.description}</p>{/if}
            <p class="mt-2 text-sm">{data.role === 'parent' ? `${chore.childName} · ` : ''}Due <time datetime={chore.dueDate}>{formatShortDate(chore.dueDate)}</time> {chore.rewardCents ? `· ${money(chore.rewardCents)} reward` : ''}</p>
            <p class="mt-3 font-semibold">{chore.rewardCents ? `Approved! You earned ${money(chore.rewardCents)}!` : 'Approved! Great work!'}</p>
          </article>
        {/each}
      </section>
    {/if}
  </section>
  <p class="mt-8"><a href={resolve('/settings/sessions')} class="text-teal-700">Signed-in devices</a></p>
  <form method="POST" action={resolve('/sign-out')}><button class="mt-8 rounded-xl border border-teal-700 px-4 py-3 text-teal-700">Sign out</button></form>
</main>
{/if}
