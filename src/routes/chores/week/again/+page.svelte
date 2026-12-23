<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { formatMediumDate } from '../../../../lib/dates/format';
  import Badge from '../../../../lib/ui/Badge.svelte';
  import EmptyState from '../../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../../lib/ui/Icon.svelte';
  import PageHeader from '../../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../../lib/ui/SegmentedNav.svelte';
  import {
    buttonClasses,
    cardClasses,
    inputClasses,
    noticeClasses,
    segmentedTabClasses
  } from '../../../../lib/ui/styles';
  import ChildAssigneeChoice from './ChildAssigneeChoice.svelte';
  import ReuseDescriptionField from './ReuseDescriptionField.svelte';
  import type { PageData } from './$types';

  type ReuseFields = {
    sourceId: string;
    sourceUpdatedAt: string;
    title: string;
    description: string;
    dueDate: string;
    reward: string;
    assigneeIds: string[];
    submissionKey: string;
  };
  type ReuseRow = {
    childId: string;
    childName: string;
    title: string;
    description: string | null;
    dueDate: string;
    rewardCents: number | null;
  };
  type ReusePreview = { sourceId: string; sourceUpdatedAt: string; rows: ReuseRow[] };
  type FormResult = { message?: string; reuseError?: ReuseFields; reuseDraft?: ReuseFields; reusePreview?: ReusePreview };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let hydrated = $state(false);
  onMount(() => {
    hydrated = true;
  });
  let reuseError = $derived(form?.reuseError);
  let reuseDraft = $derived(form?.reuseDraft);
  let reusePreview = $derived(form?.reusePreview);
  let draft = $derived.by((): ReuseFields | undefined => {
    if (reuseError) return reuseError;
    if (reuseDraft) return reuseDraft;
    if (!data.source) return undefined;
    return {
      sourceId: data.source.id,
      sourceUpdatedAt: data.source.updatedAt,
      title: data.source.title,
      description: data.source.description ?? '',
      dueDate: data.focusDate,
      reward: data.source.rewardCents === null ? '' : (data.source.rewardCents / 100).toFixed(2),
      assigneeIds: data.children.map((child) => child.id),
      submissionKey: data.submissionKey
    };
  });
  const money = (cents: number | null) => (cents === null ? 'No reward' : `$${(cents / 100).toFixed(2)}`);

  function contextQuery() {
    const params = [`date=${encodeURIComponent(data.focusDate)}`];
    if (data.query) params.push(`q=${encodeURIComponent(data.query)}`);
    if (data.page > 1) params.push(`page=${data.page}`);
    if (data.source) params.push(`source=${encodeURIComponent(data.source.id)}`);
    return params.join('&');
  }

  function sourceQuery(id: string) {
    const params = [`date=${encodeURIComponent(data.focusDate)}`, `source=${encodeURIComponent(id)}`];
    if (data.query) params.push(`q=${encodeURIComponent(data.query)}`);
    if (data.page > 1) params.push(`page=${data.page}`);
    return params.join('&');
  }
</script>

<svelte:head><title>Assign a chore again · Fleck Home Hub</title></svelte:head>

<main data-hydrated={hydrated} class="hub-page">
  <PageHeader
    title="Assign a chore again"
    description="Reuse a real household chore, then create separate to-do assignments for one or several children."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Chore management">
        <a href={resolve(`/chores/week?week=${encodeURIComponent(data.focusDate)}`)} class={segmentedTabClasses(false)}>
          Chore week
        </a>
        <a href={resolve('/verify')} class={segmentedTabClasses(false)}>Review chores</a>
        <a href={resolve('/chores/history?scope=verified')} class={segmentedTabClasses(false)}>Chore history</a>
        <a href={resolve('/chores/series')} class={segmentedTabClasses(false)}>Recurring schedules</a>
        <a href={resolve('/chores/recovery')} class={segmentedTabClasses(false)}>Missed dates</a>
      </SegmentedNav>
    {/snippet}
    {#snippet actions()}
      <a href={resolve(`/chores/week?week=${encodeURIComponent(data.focusDate)}`)} class={buttonClasses('ghost', 'sm')}>
        <Icon name="arrow-left" class="h-4 w-4 shrink-0" />
        Back to the chore week
      </a>
    {/snippet}
  </PageHeader>

  {#if form?.message && !reusePreview}
    <p role="alert" class={`${noticeClasses('alert')} mt-5`}>{form.message}</p>
  {/if}

  {#if !data.source}
    <section class={`${cardClasses('default', 'compact')} mt-6`}>
      <form
        method="GET"
        action={resolve('/chores/week/again')}
        class="flex flex-col gap-3 sm:flex-row sm:items-end"
        aria-label="Find a recent chore"
      >
        <input type="hidden" name="date" value={data.focusDate} />
        <label class="block flex-1">
          Search recent chores
          {#key data.query}
            <input
              name="q"
              maxlength="80"
              defaultValue={data.query}
              placeholder="e.g. Clean bedroom, Water plants…"
              class={`${inputClasses()} mt-1`}
            />
          {/key}
        </label>
        <div class="flex flex-wrap items-center gap-2">
          <button class={buttonClasses('primary', 'md')}>
            <Icon name="search" class="h-4 w-4 shrink-0" />
            Search
          </button>
          {#if data.query && data.items.length > 0}
            <a href={resolve(`/chores/week/again?date=${encodeURIComponent(data.focusDate)}`)} class={buttonClasses('ghost', 'md')}>
              Clear search
            </a>
          {/if}
        </div>
      </form>
    </section>

    <div class="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
      <p>Showing {data.items.length} of {data.total} recent chores.</p>
      {#if data.pageCount > 1}
        <nav aria-label="Recent chore pages" class="flex flex-wrap items-center gap-2">
          {#if data.page > 1}
            <a
              href={resolve(
                `/chores/week/again?date=${encodeURIComponent(data.focusDate)}&page=${data.page - 1}${data.query ? `&q=${encodeURIComponent(data.query)}` : ''}`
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
                `/chores/week/again?date=${encodeURIComponent(data.focusDate)}&page=${data.page + 1}${data.query ? `&q=${encodeURIComponent(data.query)}` : ''}`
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

    <section aria-label="Recent chores" class="mt-4 grid gap-3.5">
      {#each data.items as chore (chore.id)}
        <article class={`${cardClasses('default', 'compact')} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-base font-bold text-stone-950">{chore.title}</h2>
              <Badge tone={chore.rewardCents ? 'primary' : 'neutral'}>{money(chore.rewardCents)}</Badge>
            </div>
            {#if chore.description}
              <p class="mt-1 text-sm text-stone-600">{chore.description}</p>
            {/if}
            <p class="mt-1.5 text-xs font-medium text-stone-500">
              {chore.childName} · Last used <time datetime={chore.dueDate}>{formatMediumDate(chore.dueDate)}</time>
            </p>
          </div>
          <div class="shrink-0">
            <a href={resolve(`/chores/week/again?${sourceQuery(chore.id)}`)} class={buttonClasses('soft', 'md')}>
              Use this chore
            </a>
          </div>
        </article>
      {:else}
        <EmptyState
          icon="search"
          title="No chores match this search"
          description={data.query
            ? 'Try a shorter search, or clear it to see recent chores.'
            : 'Create a chore on the weekly board first, then it will appear here for reuse.'}
        >
          {#snippet actions()}
            {#if data.query}
              <a
                href={resolve(`/chores/week/again?date=${encodeURIComponent(data.focusDate)}`)}
                class={buttonClasses('secondary', 'md')}
              >
                Clear search
              </a>
            {/if}
            <a
              href={resolve(`/chores/week?week=${encodeURIComponent(data.focusDate)}&add=1#add-chore`)}
              class={buttonClasses('primary', 'md')}
            >
              Create a new chore
            </a>
          {/snippet}
        </EmptyState>
      {/each}
    </section>
  {:else}
    <section aria-label="Selected chore" class={`${cardClasses('warm', 'compact')} mt-6`}>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-lg font-bold text-stone-950">{data.source.title}</h2>
            <Badge tone={data.source.rewardCents ? 'primary' : 'neutral'}>{money(data.source.rewardCents)}</Badge>
          </div>
          {#if data.source.description}
            <p class="mt-1 text-sm text-stone-700">{data.source.description}</p>
          {/if}
          <p class="mt-1.5 text-xs font-medium text-stone-600">
            Based on {data.source.childName}'s chore
          </p>
        </div>
        <a
          href={resolve(`/chores/week/again?date=${encodeURIComponent(data.focusDate)}${data.query ? `&q=${encodeURIComponent(data.query)}` : ''}`)}
          class={buttonClasses('ghost', 'sm')}
        >
          Pick a different chore
        </a>
      </div>
    </section>

    {#if draft}
      <section id="reuse-details" class={`${cardClasses('default', 'default')} mt-6`}>
        <h2 class="text-lg font-bold text-stone-950">Review the assignments</h2>
        <form
          method="POST"
          action={`?/preview&${contextQuery()}`}
          aria-label={`Assign ${data.source.title} again`}
          class="mt-4 grid gap-4 sm:grid-cols-2"
        >
          <input type="hidden" name="sourceId" value={draft.sourceId} />
          <input type="hidden" name="sourceUpdatedAt" value={draft.sourceUpdatedAt} />
          <input type="hidden" name="submissionKey" value={draft.submissionKey} />
          <label class="block sm:col-span-2">
            Chore title
            <input
              name="title"
              required
              maxlength="120"
              defaultValue={draft.title}
              class={`${inputClasses()} mt-1`}
            />
          </label>
          <label class="block sm:col-span-2">
            Description (optional)
            <ReuseDescriptionField initial={draft.description} />
          </label>
          <label class="block">
            Date
            <input name="dueDate" type="date" required defaultValue={draft.dueDate} class={`${inputClasses()} mt-1`} />
          </label>
          <label class="block">
            Reward in dollars
            <input
              name="reward"
              type="number"
              min="0"
              max="1000000"
              step="0.01"
              defaultValue={draft.reward}
              class={`${inputClasses()} mt-1`}
            />
          </label>
          <fieldset class="sm:col-span-2">
            <legend class="text-sm font-semibold text-stone-800">Assign to</legend>
            <div class="mt-2.5 flex flex-wrap gap-2">
              {#each data.children as child (child.id)}
                <ChildAssigneeChoice id={child.id} name={child.name} initial={draft.assigneeIds.includes(child.id)} />
              {/each}
            </div>
          </fieldset>
          <div class="sm:col-span-2">
            <button class={buttonClasses('primary', 'md')}>Review assignments</button>
          </div>
        </form>
      </section>

      {#if reusePreview}
        <section aria-label="Assignment preview" class={`${cardClasses('subtle', 'default')} mt-6`}>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-lg font-bold text-stone-950">
              {reusePreview.rows.length} {reusePreview.rows.length === 1 ? 'assignment' : 'assignments'} ready
            </h2>
            <Badge tone="primary">Preview</Badge>
          </div>
          <p class="mt-1 text-sm text-teal-950/80">
            Each child gets a separate to-do chore. No earnings are created until a parent verifies completed work.
          </p>
          <ul class="mt-4 grid gap-2.5">
            {#each reusePreview.rows as row (row.childId)}
              <li
                class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal-200/70 bg-white/95 px-4 py-3 text-sm shadow-2xs"
              >
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-stone-700">
                  <strong class="font-semibold text-stone-950">{row.childName}</strong>
                  <span aria-hidden="true" class="text-stone-400">·</span>
                  <span>{row.title}</span>
                  <span aria-hidden="true" class="text-stone-400">·</span>
                  <time datetime={row.dueDate} class="font-medium text-stone-600">{row.dueDate}</time>
                </div>
                <Badge tone={row.rewardCents ? 'primary' : 'neutral'}>{money(row.rewardCents)}</Badge>
              </li>
            {/each}
          </ul>
          <form
            method="POST"
            action={`?/create&${contextQuery()}`}
            class="mt-4 flex flex-wrap items-center gap-3"
            aria-label="Create the reviewed assignments"
          >
            <input type="hidden" name="sourceId" value={draft.sourceId} />
            <input type="hidden" name="sourceUpdatedAt" value={draft.sourceUpdatedAt} />
            <input type="hidden" name="submissionKey" value={draft.submissionKey} />
            <input type="hidden" name="title" value={draft.title} />
            <input type="hidden" name="description" value={draft.description} />
            <input type="hidden" name="dueDate" value={draft.dueDate} />
            <input type="hidden" name="reward" value={draft.reward} />
            {#each draft.assigneeIds as childId (childId)}
              <input type="hidden" name="assignee" value={childId} />
            {/each}
            <button class={buttonClasses('primary', 'md')}>
              Create {reusePreview.rows.length} {reusePreview.rows.length === 1 ? 'assignment' : 'assignments'}
            </button>
          </form>
          <p class="mt-3 text-xs text-teal-950/75">Change the fields above and review again to update this preview.</p>
        </section>
      {/if}
    {/if}
  {/if}
</main>
