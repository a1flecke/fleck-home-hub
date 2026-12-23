<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatMediumDate } from '../../../lib/dates/format';
  import Badge from '../../../lib/ui/Badge.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import {
    buttonClasses,
    cardClasses,
    chipClasses,
    inputClasses,
    noticeClasses,
    segmentedTabClasses,
    type BadgeTone
  } from '../../../lib/ui/styles';
  import type { PageData } from './$types';

  type FormResult = { message: string; reworkError?: { id: string; reason: string } };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  const scopes = ['review', 'overdue', 'today', 'upcoming', 'later', 'rework', 'verified'] as const;
  const labels = {
    review: 'Waiting for review',
    overdue: 'Overdue',
    today: 'Due today',
    upcoming: 'Coming up',
    later: 'Later',
    rework: 'Needs rework',
    verified: 'Completed'
  } as const;
  const money = (cents: number | null) => (cents === null ? 'No reward' : `$${(cents / 100).toFixed(2)}`);
  // A named action replaces the whole query string, so carry the selected scope, page and child.
  let transitionAction = $derived(
    `?/transition&scope=${data.scope}&page=${data.page}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`
  );
  // Matches My Day: a child can finish work that is due or returned, not work that is still ahead.
  const canSubmit = (chore: PageData['items'][number]) =>
    (chore.status === 'todo' && chore.dueDate <= data.today) || chore.status === 'needs_rework';

  function statusBadge(chore: PageData['items'][number]): { label: string; tone: BadgeTone } {
    if (chore.status === 'todo') {
      return chore.dueDate < data.today
        ? { label: 'Overdue', tone: 'danger' }
        : { label: 'To do', tone: 'neutral' };
    }
    if (chore.status === 'pending_verification') {
      return { label: 'Waiting for parent verification', tone: 'warning' };
    }
    if (chore.status === 'needs_rework') {
      return { label: 'Needs rework', tone: 'danger' };
    }
    return {
      label: chore.rewardCents ? `Approved! You earned ${money(chore.rewardCents)}!` : 'Approved! Great work!',
      tone: 'success'
    };
  }
</script>

<svelte:head><title>Chore history · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title={data.role === 'parent' ? 'Family chore history' : 'My chore history'}
    description={`All dates for ${data.role === 'parent' ? 'your household' : 'your chores'}, in a stable order. Older work stays reachable here.`}
  >
    {#snippet subnav()}
      {#if data.role === 'parent'}
        <SegmentedNav ariaLabel="Chore management">
          <a href={resolve('/chores/week')} class={segmentedTabClasses(false)}>Chore week</a>
          <a href={resolve('/verify')} class={segmentedTabClasses(false)}>Review chores</a>
          <a href={resolve('/chores/history?scope=verified')} class={segmentedTabClasses(true)} aria-current="page">
            Chore history
          </a>
          <a href={resolve('/chores/series')} class={segmentedTabClasses(false)}>Recurring schedules</a>
          <a href={resolve('/chores/recovery')} class={segmentedTabClasses(false)}>Missed dates</a>
        </SegmentedNav>
      {/if}
    {/snippet}
  </PageHeader>

  {#if data.notice === 'verified'}
    <p role="status" class={`${noticeClasses('status')} mt-5`}>
      Chore verified. Its reward is now part of the verified balance.
    </p>
  {/if}
  {#if data.notice === 'rework'}
    <p role="status" class={`${noticeClasses('warning')} mt-5`}>
      Chore returned for rework. No reward was created.
    </p>
  {/if}
  {#if data.notice === 'submitted'}
    <p role="status" class={`${noticeClasses('status')} mt-5`}>Nice job! Waiting for a parent to check.</p>
  {/if}
  {#if form?.message}
    <p role="alert" class={`${noticeClasses('alert')} mt-5`}>{form.message}</p>
  {/if}

  <section aria-label="History filters" class={`${cardClasses('default', 'compact')} mt-6 space-y-3.5`}>
    {#if data.role === 'parent' && data.children.length}
      <div class="space-y-1.5">
        <p class="text-xs font-semibold tracking-wider text-stone-500 uppercase">Child</p>
        <nav aria-label="Filter by child" class="flex flex-wrap gap-2">
          <a
            href={resolve(`/chores/history?scope=${data.scope}`)}
            class={chipClasses(!data.childId)}
            aria-current={!data.childId ? 'page' : undefined}
          >
            All children
          </a>
          {#each data.children as child (child.id)}
            <a
              href={resolve(`/chores/history?scope=${data.scope}&page=1&child=${encodeURIComponent(child.id)}`)}
              class={chipClasses(data.childId === child.id)}
              aria-current={data.childId === child.id ? 'page' : undefined}
            >
              {child.name}
            </a>
          {/each}
        </nav>
      </div>
    {/if}

    <div class={`space-y-1.5 ${data.role === 'parent' && data.children.length ? 'border-t border-stone-200/80 pt-3.5' : ''}`}>
      <p class="text-xs font-semibold tracking-wider text-stone-500 uppercase">Status</p>
      <nav aria-label="Chore status" class="flex flex-wrap gap-2">
        {#each scopes as scope (scope)}
          <a
            href={resolve(`/chores/history?scope=${scope}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)}
            class={chipClasses(data.scope === scope)}
            aria-current={data.scope === scope ? 'page' : undefined}
          >
            {labels[scope]} ({data.counts[scope]})
          </a>
        {/each}
      </nav>
    </div>
  </section>

  <div class="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
    <p>Showing {data.items.length} of {data.total} in this view.</p>
    {#if data.pageCount > 1}
      <nav aria-label="Chore history pages" class="flex flex-wrap items-center gap-2">
        {#if data.page > 1}
          <a
            href={resolve(
              `/chores/history?scope=${data.scope}&page=${data.page - 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`
            )}
            class={buttonClasses('ghost', 'sm')}
          >
            <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
            Previous page
          </a>
        {/if}
        <span class="px-1 font-medium tabular-nums">Page {data.page} of {data.pageCount}</span>
        {#if data.page < data.pageCount}
          <a
            href={resolve(
              `/chores/history?scope=${data.scope}&page=${data.page + 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`
            )}
            class={buttonClasses('ghost', 'sm')}
          >
            Next page
            <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
          </a>
        {/if}
      </nav>
    {/if}
  </div>

  <section aria-label={labels[data.scope]} class="mt-4 grid gap-3.5">
    {#each data.items as chore (chore.id)}
      {@const statusInfo = statusBadge(chore)}
      <article class={cardClasses('default', 'default')}>
        <div class="flex flex-wrap items-start justify-between gap-2.5">
          <div class="min-w-0">
            <h2 class="text-lg font-bold text-stone-950">{chore.title}</h2>
            <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-600">
              {#if data.role === 'parent'}
                <span class="text-stone-800">{chore.childName}</span>
                <span aria-hidden="true" class="text-stone-400">·</span>
              {/if}
              <span>Due <time datetime={chore.dueDate}>{formatMediumDate(chore.dueDate)}</time></span>
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
            <Badge tone={chore.rewardCents ? 'primary' : 'neutral'}>{money(chore.rewardCents)}</Badge>
          </div>
        </div>

        {#if chore.description}
          <p class="mt-2.5 text-sm leading-relaxed text-stone-700">{chore.description}</p>
        {/if}

        {#if chore.status === 'needs_rework' && chore.reworkReason}
          <p class="mt-2.5 rounded-xl border border-rose-200/80 bg-rose-50/80 px-3.5 py-2.5 text-sm text-rose-950">
            {chore.reworkReason}
          </p>
        {/if}

        {#if data.role === 'parent' && chore.status === 'pending_verification'}
          <form
            method="POST"
            action={transitionAction}
            class="mt-4 grid gap-3 border-t border-stone-200/80 pt-4"
            aria-label={`Review ${chore.title}`}
          >
            <input type="hidden" name="id" value={chore.id} />
            <label class="block">
              Rework reason
              <input
                name="reason"
                maxlength="1000"
                defaultValue={form?.reworkError?.id === chore.id ? form.reworkError.reason : ''}
                class={`${inputClasses()} mt-1`}
              />
            </label>
            <div class="flex flex-wrap gap-2.5">
              <button name="action" value="verify" class={buttonClasses('primary', 'md')}>Verify</button>
              <button name="action" value="rework" class={buttonClasses('secondary', 'md')}>Needs rework</button>
            </div>
          </form>
        {:else if data.role === 'kid' && canSubmit(chore)}
          <form method="POST" action={transitionAction} class="mt-4 border-t border-stone-200/80 pt-4">
            <input type="hidden" name="id" value={chore.id} />
            <button name="action" value="submit" class={buttonClasses('primary', 'lg')}>Mark complete</button>
          </form>
        {/if}
      </article>
    {:else}
      <EmptyState icon="check-circle" description="No chores in this view." />
    {/each}
  </section>

  {#if data.pageCount > 1}
    <nav aria-label="Chore history pages" class="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm text-stone-600">
      {#if data.page > 1}
        <a
          href={resolve(
            `/chores/history?scope=${data.scope}&page=${data.page - 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`
          )}
          class={buttonClasses('ghost', 'sm')}
        >
          <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
          Previous page
        </a>
      {/if}
      <span class="px-1 font-medium tabular-nums">Page {data.page} of {data.pageCount}</span>
      {#if data.page < data.pageCount}
        <a
          href={resolve(
            `/chores/history?scope=${data.scope}&page=${data.page + 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`
          )}
          class={buttonClasses('ghost', 'sm')}
        >
          Next page
          <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
        </a>
      {/if}
    </nav>
  {/if}
</main>
