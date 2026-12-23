<script lang="ts">
  import { resolve } from '$app/paths';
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
    segmentedTabClasses,
    type BadgeTone
  } from '../../../lib/ui/styles';
  import Disclosure from '../../calendar/Disclosure.svelte';
  import ScheduleDayChoice from './ScheduleDayChoice.svelte';
  import SeriesDescriptionField from './SeriesDescriptionField.svelte';
  import type { PageData } from './$types';

  type SeriesError = {
    id: string;
    title: string;
    description: string;
    assignee: string;
    startDate: string;
    endDate: string;
    weekdays: number[];
    reward: string;
  };
  type ScheduleFields = {
    id: string;
    updatedAt: string;
    title: string;
    description: string;
    assignee: string;
    effectiveDate: string;
    endDate: string;
    weekdays: number[];
    reward: string;
  };
  type SchedulePreview = {
    seriesId: string;
    title: string;
    state: string;
    oldPattern: string;
    newPattern: string;
    firstAffectedDate: string;
    addDates: string[];
    keepDates: string[];
    cancelDates: string[];
    preservedDates: string[];
    counts: { add: number; keep: number; cancel: number; preserved: number };
    draft: ScheduleFields;
  };
  type FormResult = {
    message?: string;
    seriesError?: SeriesError;
    scheduleError?: ScheduleFields;
    schedulePreview?: SchedulePreview;
  };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let seriesError = $derived(form?.seriesError);
  let scheduleError = $derived(form?.scheduleError);
  let schedulePreview = $derived(form?.schedulePreview);
  let newSeries = $derived(seriesError && !seriesError.id ? seriesError : undefined);
  let recurringTitle = $derived(newSeries?.title ?? '');
  let recurringDescription = $derived(newSeries?.description ?? '');
  let recurringEnd = $derived(newSeries?.endDate ?? '');
  let recurringReward = $derived(newSeries?.reward ?? '');
  let recurringDays = $derived(newSeries?.weekdays ?? []);
  let recurringStart = $derived(newSeries?.startDate ?? data.today);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const money = (cents: number | null) => (cents === null ? 'No reward' : `$${(cents / 100).toFixed(2)}`);

  function stateTone(state: string): BadgeTone {
    if (state === 'active') return 'success';
    if (state === 'paused') return 'warning';
    return 'neutral';
  }

  function draftFor(series: PageData['items'][number]) {
    const rejected = scheduleError?.id === series.id ? scheduleError : undefined;
    const proposed = schedulePreview?.seriesId === series.id ? schedulePreview.draft : undefined;
    const values = rejected ?? proposed;
    return {
      id: series.id,
      updatedAt: values?.updatedAt ?? series.updatedAt,
      title: values?.title ?? series.title,
      description: values?.description ?? series.description ?? '',
      assignee: values?.assignee ?? series.assigneeId,
      effectiveDate: values?.effectiveDate ?? (data.tomorrow > series.startDate ? data.tomorrow : series.startDate),
      endDate: values?.endDate ?? series.endDate ?? '',
      weekdays: values?.weekdays ?? (JSON.parse(series.weekdays) as number[]),
      reward: values?.reward ?? (series.rewardCents === null ? '' : (series.rewardCents / 100).toFixed(2))
    };
  }
</script>

<svelte:head><title>Recurring chores · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Recurring chores"
    description={`Scheduled in ${data.timezone}. A schedule change starts on the effective date you choose; today's, submitted, rework and completed chores keep their existing values.`}
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Chore management">
        <a href={resolve('/chores/week')} class={segmentedTabClasses(false)}>Chore week</a>
        <a href={resolve('/verify')} class={segmentedTabClasses(false)}>Review chores</a>
        <a href={resolve('/chores/history?scope=verified')} class={segmentedTabClasses(false)}>Chore history</a>
        <a href={resolve('/chores/series')} class={segmentedTabClasses(true)} aria-current="page">Recurring schedules</a>
        <a href={resolve('/chores/recovery')} class={segmentedTabClasses(false)}>Missed dates</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  {#if data.notice === 'revised'}
    <p role="status" class={`${noticeClasses('status')} mt-5`}>
      Schedule updated. Old unstarted dates were removed and completed work is unchanged.
    </p>
  {/if}
  {#if data.notice === 'saved'}
    <p role="status" class={`${noticeClasses('status')} mt-5`}>Recurring chore saved.</p>
  {/if}
  {#if data.notice === 'updated'}
    <p role="status" class={`${noticeClasses('status')} mt-5`}>Recurring chore updated.</p>
  {/if}
  {#if form?.message}
    <p role="alert" class={`${noticeClasses('alert')} mt-5`}>{form.message}</p>
  {/if}

  <Disclosure class={`${cardClasses('default', 'compact')} mt-6`} expanded={!!newSeries}>
    <summary class="text-base font-bold text-stone-950">Add a recurring chore</summary>
    {#if data.children.length}
      <form method="POST" action="?/series" class="mt-4 grid gap-4 sm:grid-cols-2">
        <label class="block">
          Recurring chore title
          <input
            name="title"
            required
            maxlength="120"
            defaultValue={recurringTitle}
            class={`${inputClasses()} mt-1`}
          />
        </label>
        <label class="block">
          Recurring assigned child
          <select name="assignee" class={`${inputClasses()} mt-1`}>
            {#each data.children as child (child.id)}
              <option value={child.id} selected={child.id === newSeries?.assignee}>{child.name}</option>
            {/each}
          </select>
        </label>
        <label class="block sm:col-span-2">
          Description (optional)
          <textarea
            name="description"
            maxlength="1000"
            rows="3"
            bind:value={recurringDescription}
            class={`${inputClasses()} mt-1 min-h-20 resize-y`}
          ></textarea>
        </label>
        <label class="block">
          Starts on
          <input
            name="startDate"
            type="date"
            required
            bind:value={recurringStart}
            class={`${inputClasses()} mt-1`}
          />
        </label>
        <label class="block">
          Ends on (optional)
          <input name="endDate" type="date" bind:value={recurringEnd} class={`${inputClasses()} mt-1`} />
        </label>
        <fieldset class="sm:col-span-2">
          <legend class="text-sm font-semibold text-stone-800">Repeat on</legend>
          <div class="mt-2 flex flex-wrap gap-2">
            {#each days as day, index (day)}
              <ScheduleDayChoice {index} label={day} initial={recurringDays.includes(index)} />
            {/each}
          </div>
        </fieldset>
        <label class="block sm:max-w-xs">
          Recurring reward in dollars
          <input
            name="reward"
            type="number"
            min="0"
            max="1000000"
            step="0.01"
            defaultValue={recurringReward}
            class={`${inputClasses()} mt-1`}
          />
        </label>
        <div class="sm:col-span-2">
          <button class={buttonClasses('primary', 'md')}>Add recurring chore</button>
        </div>
      </form>
    {:else}
      <p class="mt-3 text-sm text-stone-600">Add a child account before assigning a recurring chore.</p>
    {/if}
  </Disclosure>

  <section class="mt-7" aria-labelledby="schedules-heading">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 id="schedules-heading" class="text-xl font-bold text-stone-950">Schedules</h2>
      <nav aria-label="Schedule pages" class="flex flex-wrap items-center gap-2 text-sm text-stone-600">
        {#if data.page > 1}
          <a href={resolve(`/chores/series?page=${data.page - 1}`)} class={buttonClasses('ghost', 'sm')}>
            <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
            Previous page
          </a>
        {/if}
        <span class="px-1 font-medium tabular-nums">Page {data.page} of {data.pageCount}</span>
        {#if data.page < data.pageCount}
          <a href={resolve(`/chores/series?page=${data.page + 1}`)} class={buttonClasses('ghost', 'sm')}>
            Next page
            <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
          </a>
        {/if}
      </nav>
    </div>

    {#if !data.items.length}
      <div class="mt-4">
        <EmptyState
          icon="repeat"
          description="No recurring chores yet."
        />
      </div>
    {:else}
      <div class="mt-4 space-y-4">
        {#each data.items as series (series.id)}
          {@const draft = draftFor(series)}
          {@const weekdayList = (JSON.parse(series.weekdays) as number[]).map((day: number) => days[day]).join(', ')}
          <article id={`series-${series.id}`} class={cardClasses('default', 'default')}>
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-lg font-bold text-stone-950">{series.title}</h3>
                  <Badge tone={stateTone(series.state)}>{series.state}</Badge>
                </div>
                <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-700">
                  <span class="font-medium text-stone-900">{series.childName}</span>
                  <span aria-hidden="true" class="text-stone-400">·</span>
                  <span>{weekdayList}</span>
                </p>
              </div>
              <Badge tone={series.rewardCents ? 'primary' : 'neutral'}>{money(series.rewardCents)}</Badge>
            </div>

            <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-stone-600">
              <p>
                Effective from {series.effectiveDate}{series.endDate ? ` through ${series.endDate}` : ''}
              </p>
              {#if series.state === 'active'}
                <p class="inline-flex items-center gap-1.5 text-stone-700">
                  <Icon name="clock" class="h-3.5 w-3.5 text-teal-700" />
                  {series.next ? `Next: ${series.next}` : 'No upcoming occurrence in the next seven days.'}
                </p>
              {/if}
            </div>

            {#if series.skips.length}
              <p class="mt-2.5 rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2 text-xs font-medium text-stone-600">
                Skipped: {series.skips.join(', ')}{#if series.skipCount > series.skips.length} · {series.skipCount - series.skips.length} older in history{/if}
              </p>
            {/if}

            {#if series.state !== 'ended'}
              <div class="mt-4 space-y-4 border-t border-stone-200/80 pt-4">
                <details
                  class="hub-disclosure rounded-xl border border-stone-200/85 bg-stone-50/60 px-4 py-3"
                  {...(scheduleError?.id === series.id || schedulePreview?.seriesId === series.id || data.focus === series.id
                    ? { open: true }
                    : {})}
                >
                  <summary class="text-sm font-semibold text-stone-900">Change schedule</summary>
                  <form
                    method="POST"
                    action={`?/previewSchedule&page=${data.page}`}
                    class="mt-4 grid gap-4 sm:grid-cols-2"
                    aria-label={`Change schedule for ${series.title}`}
                  >
                    <input type="hidden" name="id" value={series.id} />
                    <input type="hidden" name="updatedAt" value={draft.updatedAt} />
                    <label class="block">
                      Recurring chore title
                      <input
                        name="title"
                        defaultValue={draft.title}
                        required
                        maxlength="120"
                        class={`${inputClasses()} mt-1`}
                      />
                    </label>
                    <label class="block">
                      Recurring assigned child
                      <select name="assignee" class={`${inputClasses()} mt-1`}>
                        {#each data.children as child (child.id)}
                          <option value={child.id} selected={child.id === draft.assignee}>{child.name}</option>
                        {/each}
                      </select>
                    </label>
                    <label class="block sm:col-span-2">
                      Description (optional)
                      <SeriesDescriptionField initial={draft.description} />
                    </label>
                    <label class="block">
                      Effective from
                      <input
                        name="effectiveDate"
                        type="date"
                        required
                        defaultValue={draft.effectiveDate}
                        min={data.tomorrow}
                        class={`${inputClasses()} mt-1`}
                      />
                    </label>
                    <label class="block">
                      Ends on (optional)
                      <input name="endDate" type="date" defaultValue={draft.endDate} class={`${inputClasses()} mt-1`} />
                    </label>
                    <fieldset class="sm:col-span-2">
                      <legend class="text-sm font-semibold text-stone-800">Repeat on</legend>
                      <div class="mt-2 flex flex-wrap gap-2">
                        {#each days as day, index (day)}
                          <ScheduleDayChoice {index} label={day} initial={draft.weekdays.includes(index)} />
                        {/each}
                      </div>
                    </fieldset>
                    <label class="block sm:max-w-xs">
                      Recurring reward in dollars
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
                    <div class="sm:col-span-2">
                      <button class={buttonClasses('primary', 'md')}>Preview schedule change</button>
                    </div>
                  </form>
                </details>

                {#if schedulePreview?.seriesId === series.id}
                  <section aria-label="Proposed schedule change" class={`${cardClasses('warm', 'compact')} space-y-3`}>
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <h4 class="text-base font-bold text-stone-950">Review change for {series.title}</h4>
                      <Badge tone="warning">Preview</Badge>
                    </div>

                    <div class="grid gap-2 rounded-xl border border-amber-200/80 bg-white/80 p-3.5 text-sm sm:grid-cols-2">
                      <p class="text-stone-700"><strong class="text-stone-900">Old pattern:</strong> {schedulePreview.oldPattern}</p>
                      <p class="text-stone-700"><strong class="text-stone-900">New pattern:</strong> {schedulePreview.newPattern}</p>
                      <p class="text-stone-700 sm:col-span-2">
                        <strong class="text-stone-900">First affected date:</strong>
                        <time datetime={schedulePreview.firstAffectedDate}>{schedulePreview.firstAffectedDate}</time>
                      </p>
                    </div>

                    {#if schedulePreview.state === 'paused'}
                      <p class="rounded-xl border border-amber-300/80 bg-amber-100/70 px-3 py-2 text-sm font-semibold text-amber-950">
                        This series is paused. New dates will appear after you resume it.
                      </p>
                    {/if}

                    <p class="text-sm text-stone-700">
                      {schedulePreview.counts.add} {schedulePreview.counts.add === 1 ? 'date will be added' : 'dates will be added'}, {schedulePreview.counts.cancel} unstarted {schedulePreview.counts.cancel === 1 ? 'occurrence will be removed' : 'occurrences will be removed'}, {schedulePreview.counts.keep} will stay, and {schedulePreview.counts.preserved} submitted or completed {schedulePreview.counts.preserved === 1 ? 'occurrence stays' : 'occurrences stay'}.
                    </p>

                    {#if schedulePreview.addDates.length || schedulePreview.cancelDates.length || schedulePreview.preservedDates.length}
                      <div class="space-y-1.5 text-sm">
                        {#if schedulePreview.addDates.length}
                          <p class="rounded-lg border border-emerald-200/80 bg-emerald-50/75 px-3 py-1.5 text-emerald-950">
                            <strong>Add:</strong> {schedulePreview.addDates.join(', ')}{#if schedulePreview.counts.add > schedulePreview.addDates.length} and more{/if}
                          </p>
                        {/if}
                        {#if schedulePreview.cancelDates.length}
                          <p class="rounded-lg border border-rose-200/80 bg-rose-50/75 px-3 py-1.5 text-rose-950">
                            <strong>Remove old unstarted dates:</strong> {schedulePreview.cancelDates.join(', ')}{#if schedulePreview.counts.cancel > schedulePreview.cancelDates.length} and more{/if}
                          </p>
                        {/if}
                        {#if schedulePreview.preservedDates.length}
                          <p class="rounded-lg border border-stone-200/80 bg-white/80 px-3 py-1.5 text-stone-800">
                            <strong>Keep submitted or completed:</strong> {schedulePreview.preservedDates.join(', ')}
                          </p>
                        {/if}
                      </div>
                    {/if}

                    <form
                      method="POST"
                      action={`?/reviseSchedule&page=${data.page}`}
                      class="flex flex-wrap items-center gap-2.5 pt-1"
                      aria-label={`Save schedule change for ${series.title}`}
                    >
                      <input type="hidden" name="id" value={series.id} />
                      <input type="hidden" name="updatedAt" value={schedulePreview.draft.updatedAt} />
                      <input type="hidden" name="title" value={schedulePreview.draft.title} />
                      <input type="hidden" name="description" value={schedulePreview.draft.description} />
                      <input type="hidden" name="assignee" value={schedulePreview.draft.assignee} />
                      <input type="hidden" name="effectiveDate" value={schedulePreview.draft.effectiveDate} />
                      <input type="hidden" name="endDate" value={schedulePreview.draft.endDate} />
                      {#each schedulePreview.draft.weekdays as weekday (weekday)}
                        <input type="hidden" name="weekday" value={weekday} />
                      {/each}
                      <input type="hidden" name="reward" value={schedulePreview.draft.reward} />
                      <button class={buttonClasses('primary', 'md')}>Save schedule change</button>
                      <a href={resolve(`/chores/series?page=${data.page}#series-${series.id}`)} class={buttonClasses('ghost', 'md')}>
                        Cancel preview
                      </a>
                    </form>
                  </section>
                {/if}

                <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
                  <form method="POST" action={`?/seriesControl&page=${data.page}`} class="flex flex-wrap items-end gap-2.5">
                    <input type="hidden" name="id" value={series.id} />
                    <input type="hidden" name="action" value="skip" />
                    <label class="block">
                      <span class="block text-xs font-semibold text-stone-600">Skip a date</span>
                      <input name="date" type="date" required class={`${inputClasses()} mt-1 w-auto min-w-40`} />
                    </label>
                    <button class={buttonClasses('soft', 'md')}>Skip occurrence</button>
                  </form>

                  <form method="POST" action={`?/seriesControl&page=${data.page}`} class="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={series.id} />
                    <button
                      name="action"
                      value={series.state === 'active' ? 'paused' : 'active'}
                      class={buttonClasses('ghost', 'md')}
                    >
                      <Icon name={series.state === 'active' ? 'pause' : 'play'} class="h-4 w-4 shrink-0" />
                      {series.state === 'active' ? 'Pause' : 'Resume'}
                    </button>
                    <button name="action" value="ended" class={buttonClasses('danger', 'md')}>End series</button>
                  </form>
                </div>
              </div>
            {/if}
          </article>
        {/each}
      </div>
    {/if}
  </section>
</main>
