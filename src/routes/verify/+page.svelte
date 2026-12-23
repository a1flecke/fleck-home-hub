<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatMediumDate } from '../../lib/dates/format';
  import { groupReviewItems } from '../../lib/chores/review';
  import Badge from '../../lib/ui/Badge.svelte';
  import Card from '../../lib/ui/Card.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../lib/ui/SegmentedNav.svelte';
  import {
    buttonClasses,
    chipClasses,
    inputClasses,
    segmentedTabClasses
  } from '../../lib/ui/styles';
  import Disclosure from '../calendar/Disclosure.svelte';
  import type { PageData } from './$types';

  type ReviewError = { id: string; action: string; reason: string };
  type FormResult = { message: string; reviewError?: ReviewError };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();

  const localDate = (timestamp: string) => {
    const parsed = new Date(timestamp);
    return Number.isNaN(parsed.getTime())
      ? ''
      : new Intl.DateTimeFormat('en-CA', {
          timeZone: data.timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).format(parsed);
  };

  let groups = $derived(groupReviewItems(data.items, localDate));
  let childGroups = $derived.by(() => {
    const children: { childId: string; childName: string; pendingCents: number; dates: typeof groups }[] = [];
    for (const group of groups) {
      let child = children.find((item) => item.childId === group.childId);
      if (!child) {
        child = { childId: group.childId, childName: group.childName, pendingCents: 0, dates: [] };
        children.push(child);
      }
      child.dates.push(group);
      child.pendingCents += group.pendingCents;
    }
    return children;
  });

  let reasons = $derived.by(() => {
    let values: Record<string, string> = $state(
      Object.fromEntries(
        data.items.map((chore) => [chore.id, form?.reviewError?.id === chore.id ? form.reviewError.reason : ''])
      )
    );
    return values;
  });

  let summaryById = $derived(new Map(data.summaries.map((summary) => [summary.id, summary])));
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const reviewAction = $derived(
    `?/review&page=${data.page}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`
  );
</script>

<svelte:head><title>Review completed chores · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Review completed chores"
    description="Verify work to record its earning credit, or return it with a reason. Pending verification rewards are not earned until you verify them."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Chore management">
        <a href={resolve('/chores/week')} class={segmentedTabClasses(false)}>Chore week</a>
        <a href={resolve('/verify')} class={segmentedTabClasses(true)} aria-current="page">Review chores</a>
        <a href={resolve('/chores/history?scope=verified')} class={segmentedTabClasses(false)}>Chore history</a>
        <a href={resolve('/chores/series')} class={segmentedTabClasses(false)}>Recurring schedules</a>
        <a href={resolve('/chores/recovery')} class={segmentedTabClasses(false)}>Missed dates</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  <Card as="section" ariaLabel="Review summary" tone="warm" class="mt-6">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-bold text-stone-950">Pending review</h2>
      <Badge tone={data.pendingCount > 0 ? 'warning' : 'success'}>
        {data.pendingCount > 0 ? 'Pending verification' : 'All caught up'}
      </Badge>
    </div>

    <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="rounded-xl border border-amber-200/80 bg-white/85 px-4 py-3.5">
        <p class="text-xs font-semibold tracking-wider text-stone-500 uppercase">Waiting for review</p>
        <p class="mt-1 text-base font-bold text-stone-950 tabular-nums">
          {data.pendingCount} {data.pendingCount === 1 ? 'submission' : 'submissions'} · {money(data.pendingCents)} in pending rewards
        </p>
        <p class="mt-1 text-xs leading-relaxed text-stone-600">
          Pending rewards are not part of a child's verified balance. Verification records the earning credit exactly once.
        </p>
      </div>
      <div class="rounded-xl border border-amber-200/80 bg-white/85 px-4 py-3.5">
        <p class="text-xs font-semibold tracking-wider text-stone-500 uppercase">Verified balance</p>
        <p class="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 text-sm font-semibold text-stone-900 tabular-nums">
          Verified earnings owed so far: {money(data.verifiedOwed)}
        </p>
        <p class="mt-1 text-xs leading-relaxed text-stone-600">
          Ready for the next payout once you record payment from My Day.
        </p>
      </div>
    </div>
  </Card>

  {#if data.notice === 'verified'}
    <Notice tone="status" class="mt-5">Chore verified. Its reward was recorded once in verified earnings.</Notice>
  {/if}
  {#if data.notice === 'rework'}
    <Notice tone="warning" class="mt-5">Work returned for rework. No reward was created.</Notice>
  {/if}
  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {/if}

  <nav aria-label="Filter by child" class="mt-6 flex flex-wrap gap-2">
    <a
      href={resolve('/verify')}
      class={chipClasses(!data.childId)}
      aria-current={!data.childId ? 'page' : undefined}
    >
      All children ({data.pendingCount})
    </a>
    {#each data.children as child (child.id)}
      <a
        href={resolve(`/verify?child=${encodeURIComponent(child.id)}`)}
        class={chipClasses(data.childId === child.id)}
        aria-current={data.childId === child.id ? 'page' : undefined}
      >
        {child.name} ({summaryById.get(child.id)?.pendingCount ?? 0})
      </a>
    {/each}
  </nav>

  <div class="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
    <p>Showing {data.items.length} of {data.total} submissions{data.childId ? ' for this child' : ''}.</p>
    {#if data.pageCount > 1}
      <nav aria-label="Review queue pages" class="flex flex-wrap items-center gap-2">
        {#if data.page > 1}
          <a
            href={resolve(`/verify?page=${data.page - 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)}
            class={buttonClasses('ghost', 'sm')}
          >
            <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
            Previous page
          </a>
        {/if}
        <span class="px-1 font-medium tabular-nums">Page {data.page} of {data.pageCount}</span>
        {#if data.page < data.pageCount}
          <a
            href={resolve(`/verify?page=${data.page + 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)}
            class={buttonClasses('ghost', 'sm')}
          >
            Next page
            <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
          </a>
        {/if}
      </nav>
    {/if}
  </div>

  {#if !data.items.length}
    <EmptyState
      icon="check-circle"
      title="Nothing waiting for review"
      description="No completed chores are waiting for review. Children see rewards only after verification."
      class="mt-6"
    />
  {/if}

  {#each childGroups as child (child.childId)}
    {@const childSummary = summaryById.get(child.childId)}
    <section class="mt-7 min-w-0" aria-label={`Submissions for ${child.childName}`}>
      <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-stone-200/80 pb-2.5">
        <h2 class="text-xl font-bold text-stone-950">{child.childName}</h2>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-stone-600 tabular-nums">
          <span>
            On this page: {child.dates.reduce((total, group) => total + group.items.length, 0)} submissions · {money(child.pendingCents)} pending
          </span>
          {#if childSummary}
            <span aria-hidden="true" class="text-stone-300">·</span>
            <span>Verified owed: {money(childSummary.owed)}</span>
          {/if}
        </div>
      </div>

      {#each child.dates as group (group.key)}
        <div class="mt-4">
          <h3 class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-stone-700">
            <Icon name="clock" class="h-3.5 w-3.5 shrink-0 text-stone-400" />
            {#if group.date}
              <time datetime={group.date}>{formatMediumDate(group.date)}</time>
            {:else}
              <span>Unknown date</span>
            {/if}
            <span aria-hidden="true" class="text-stone-300">·</span>
            <span class="tabular-nums">
              {group.items.length} {group.items.length === 1 ? 'submission' : 'submissions'} · {money(group.pendingCents)} pending
            </span>
          </h3>

          <div class="mt-2.5 grid gap-3.5">
            {#each group.items as chore (chore.id)}
              {@const isReworkError = form?.reviewError?.id === chore.id}
              <Card as="article" ariaLabel={`Review ${chore.title}`} class="min-w-0">
                <div class="flex flex-wrap items-start justify-between gap-2.5">
                  <div class="min-w-0">
                    <h4 class="text-lg font-bold text-stone-950">{chore.title}</h4>
                    <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-600">
                      <span>Due <time datetime={chore.dueDate}>{formatMediumDate(chore.dueDate)}</time></span>
                    </p>
                  </div>
                  <div class="flex flex-wrap items-center gap-1.5">
                    <Badge tone="warning">Pending verification</Badge>
                    <Badge tone={!chore.rewardCents ? 'neutral' : 'primary'} class="tabular-nums">
                      {!chore.rewardCents ? 'No reward' : `${money(chore.rewardCents)} pending reward`}
                    </Badge>
                  </div>
                </div>

                {#if chore.description}
                  <p class="mt-2.5 text-sm leading-relaxed text-stone-700">{chore.description}</p>
                {/if}

                <form method="POST" action={reviewAction} class="mt-4 grid gap-3 border-t border-stone-200/80 pt-4">
                  <input type="hidden" name="id" value={chore.id} />
                  <div class="flex flex-wrap items-center gap-3">
                    <button name="action" value="verify" class={`${buttonClasses('primary', 'md')} tabular-nums`}>
                      <Icon name="check" class="h-4 w-4 shrink-0" />
                      {!chore.rewardCents ? 'Verify' : `Verify and record ${money(chore.rewardCents)}`}
                    </button>
                  </div>

                  <Disclosure expanded={isReworkError}>
                    <summary class="min-h-9 rounded-lg px-1 py-1 text-sm font-semibold text-stone-700 hover:text-teal-800">Return for rework…</summary>
                    <div class="mt-2 grid gap-3 rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5">
                      <label class="block text-sm font-medium text-stone-900">
                        Reason for returning work <span class="font-normal text-stone-600">(required)</span>
                        <textarea
                          name="reason"
                          rows="2"
                          maxlength="1000"
                          bind:value={reasons[chore.id]}
                          class={`${inputClasses(isReworkError)} mt-1.5`}
                        ></textarea>
                      </label>
                      <div>
                        <button name="action" value="rework" class={buttonClasses('secondary', 'md')}>
                          Return for rework
                        </button>
                      </div>
                    </div>
                  </Disclosure>
                </form>
              </Card>
            {/each}
          </div>
        </div>
      {/each}
    </section>
  {/each}

  {#if data.pageCount > 1}
    <nav aria-label="Review queue pages" class="mt-7 flex flex-wrap items-center justify-center gap-2 text-sm text-stone-600">
      {#if data.page > 1}
        <a
          href={resolve(`/verify?page=${data.page - 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)}
          class={buttonClasses('ghost', 'sm')}
        >
          <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
          Previous page
        </a>
      {/if}
      <span class="px-1 font-medium tabular-nums">Page {data.page} of {data.pageCount}</span>
      {#if data.page < data.pageCount}
        <a
          href={resolve(`/verify?page=${data.page + 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)}
          class={buttonClasses('ghost', 'sm')}
        >
          Next page
          <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
        </a>
      {/if}
    </nav>
  {/if}
</main>
