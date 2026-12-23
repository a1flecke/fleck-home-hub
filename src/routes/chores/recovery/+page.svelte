<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatFullDate, formatMediumDate } from '../../../lib/dates/format';
  import Badge from '../../../lib/ui/Badge.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import {
    buttonClasses,
    cardClasses,
    inputClasses,
    noticeClasses,
    segmentedTabClasses
  } from '../../../lib/ui/styles';
  import type { ActionData, PageData } from './$types';

  let { data, form }: { data: PageData; form: ActionData } = $props();
  const formatReward = (cents: number | null) =>
    cents === null
      ? 'none'
      : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
</script>

<svelte:head><title>Chore recovery · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Review missed dates"
    description="These dates have no recorded chore or skip. A missing date does not mean work was missed. Leave any date for later, skip it, or create one late chore."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Chore management">
        <a href={resolve('/chores/week')} class={segmentedTabClasses(false)}>Chore week</a>
        <a href={resolve('/verify')} class={segmentedTabClasses(false)}>Review chores</a>
        <a href={resolve('/chores/history?scope=verified')} class={segmentedTabClasses(false)}>Chore history</a>
        <a href={resolve('/chores/series')} class={segmentedTabClasses(false)}>Recurring schedules</a>
        <a href={resolve('/chores/recovery')} class={segmentedTabClasses(true)} aria-current="page">Missed dates</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  <div class={`${cardClasses('warm', 'compact')} mt-5 flex items-start gap-3 text-sm text-amber-950`}>
    <Icon name="info" class="mt-0.5 h-4 w-4 shrink-0 text-amber-800" />
    <p class="leading-relaxed">
      Past pause, assignment, and reward history may be incomplete. Confirm the child and amount before creating a chore. Only parent verification of submitted work creates earnings.
    </p>
  </div>

  {#if form?.message}
    <p role="alert" class={`${noticeClasses('alert')} mt-4`}>{form.message}</p>
  {/if}
  {#if data.notice === 'created'}
    <p role="status" class={`${noticeClasses('status')} mt-4`}>
      Late chore created. It has not been submitted or earned.
    </p>
  {/if}
  {#if data.notice === 'skipped'}
    <p role="status" class={`${noticeClasses('status')} mt-4`}>Date skipped.</p>
  {/if}

  <div class="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
    <p>Showing one recurring chore at a time, for the previous 30 days.</p>
    {#if data.page > 0 || data.hasNext}
      <nav aria-label="Recovery pages" class="flex flex-wrap items-center gap-2">
        {#if data.page > 0}
          <a class={buttonClasses('secondary', 'sm')} href={resolve(`/chores/recovery?page=${data.page - 1}`)}>
            <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
            Previous chore
          </a>
        {/if}
        {#if data.hasNext}
          <a class={buttonClasses('secondary', 'sm')} href={resolve(`/chores/recovery?page=${data.page + 1}`)}>
            Next chore
            <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
          </a>
        {/if}
      </nav>
    {/if}
  </div>

  <section aria-label="Dates to review" class="mt-4 grid gap-4">
    {#each data.gaps as gap (gap.seriesId + '/' + gap.date)}
      {@const draft = form?.draft?.seriesId === gap.seriesId && form?.draft?.date === gap.date ? form.draft : undefined}
      <article class={cardClasses('default', 'default')}>
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-lg font-bold text-stone-950">{gap.title}</h2>
            <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600">
              <span class="font-medium text-stone-900">{gap.childName}</span>
              <span aria-hidden="true" class="text-stone-400">·</span>
              <time datetime={gap.date}>{formatFullDate(gap.date)}</time>
            </p>
          </div>
          <Badge tone={gap.rewardCents ? 'primary' : 'neutral'}>
            {gap.rewardCents === null ? 'No reward' : formatReward(gap.rewardCents)}
          </Badge>
        </div>

        <p class="mt-3 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-700">
          Historical schedule and reward need review. Current series reward: <strong class="font-semibold text-stone-900">{formatReward(gap.rewardCents)}</strong>.
        </p>

        <form
          method="POST"
          action={'?/decide&page=' + data.page}
          aria-label={'Create late chore for ' + gap.title + ' on ' + gap.date}
          class="mt-4 grid gap-3.5"
        >
          <input type="hidden" name="seriesId" value={gap.seriesId} />
          <input type="hidden" name="date" value={gap.date} />
          <input type="hidden" name="reviewed" value={draft?.reviewed ?? gap.reviewed} />
          <input type="hidden" name="assigneeId" value={draft?.assigneeId || gap.assigneeId} />
          <label class="block sm:max-w-sm">
            Confirmed reward in dollars
            <span class="ml-1 text-xs font-normal text-stone-500">(enter 0 for no reward)</span>
            <input
              name="reward"
              type="text"
              inputmode="decimal"
              required
              defaultValue={draft?.reward ?? ''}
              class={`${inputClasses()} mt-1`}
            />
          </label>
          <label
            class="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-200/90 bg-stone-50/70 p-3.5 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300 has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50/70"
          >
            <input
              type="checkbox"
              name="confirmed"
              value="yes"
              required
              defaultChecked={draft?.confirmed ?? false}
              class="mt-0.5 h-5 w-5 shrink-0"
            />
            <span>
              I confirm this late chore for {gap.childName} on {formatMediumDate(gap.date)} and the reward above.
            </span>
          </label>
          <div>
            <button name="decision" value="create" class={buttonClasses('primary', 'md')}>Create late chore</button>
          </div>
        </form>

        <form
          method="POST"
          action={'?/decide&page=' + data.page}
          aria-label={'Skip ' + gap.title + ' on ' + gap.date}
          class="mt-3.5 border-t border-stone-200/80 pt-3.5"
        >
          <input type="hidden" name="seriesId" value={gap.seriesId} />
          <input type="hidden" name="date" value={gap.date} />
          <input type="hidden" name="reviewed" value={draft?.reviewed ?? gap.reviewed} />
          <button name="decision" value="skip" class={buttonClasses('ghost', 'md')}>Skip this date</button>
        </form>
      </article>
    {:else}
      <EmptyState
        icon="check-circle"
        description={data.page > 0 || data.hasNext
          ? 'No dates need review for this recurring chore in the previous 30 days. Use Previous chore or Next chore to check other recurring chores.'
          : 'No dates need review for eligible active recurring chores in the previous 30 days.'}
      />
    {/each}
  </section>
</main>
