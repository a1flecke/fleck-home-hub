<script lang="ts">
  import { resolve } from '$app/paths';
  import { addCalendarDays } from '../../../lib/calendar/dates';
  import { formatShortDate } from '../../../lib/dates/format';
  import Badge from '../../../lib/ui/Badge.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import {
    buttonClasses,
    cardClasses,
    chipClasses,
    choreStatusBadge,
    inputClasses,
    noticeClasses,
    segmentedTabClasses
  } from '../../../lib/ui/styles';
  import Disclosure from '../../calendar/Disclosure.svelte';
  import ChoreDescriptionField from './ChoreDescriptionField.svelte';
  import type { PageData } from './$types';

  type CreateError = { title: string; description: string; assignee: string; dueDate: string; reward: string; shared?: boolean };
  type EditError = { id: string; updatedAt: string; title: string; description: string; assignee: string; dueDate: string; reward: string; shared?: boolean };
  type CancelError = { id: string; updatedAt: string };
  type FormResult = { message: string; createError?: CreateError; editError?: EditError; cancelError?: CancelError };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let createError = $derived(form?.createError);
  let createDescription = $derived(createError?.description ?? '');
  let editError = $derived(form?.editError);
  let cancelError = $derived(form?.cancelError);
  const statusOrder = ['all', 'todo', 'pending_verification', 'needs_rework', 'verified'] as const;
  const statusLabels = {
    all: 'All statuses',
    todo: 'To do',
    pending_verification: 'Waiting for review',
    needs_rework: 'Needs rework',
    verified: 'Verified'
  } as const;
  const money = (cents: number | null) => (cents ? `$${(cents / 100).toFixed(2)}` : 'No reward');
  let totalInWeek = $derived(Object.values(data.counts).reduce((total, count) => total + count, 0));

  function weekQuery(changes: { week?: string; child?: string; status?: string; date?: string; add?: boolean } = {}) {
    const params = [`week=${encodeURIComponent(changes.week ?? data.start)}`];
    const child = changes.child ?? data.childId;
    const status = changes.status ?? data.status;
    if (child) params.push(`child=${encodeURIComponent(child)}`);
    if (status && status !== 'all') params.push(`status=${encodeURIComponent(status)}`);
    if (changes.date) params.push(`date=${encodeURIComponent(changes.date)}`);
    if (changes.add) params.push('add=1');
    return `${params.join('&')}${changes.add ? '#add-chore' : ''}`;
  }

  function actionUrl(action: 'edit' | 'cancel') {
    const params = [`week=${encodeURIComponent(data.start)}`, `date=${encodeURIComponent(data.focusDate)}`];
    if (data.childId) params.push(`child=${encodeURIComponent(data.childId)}`);
    if (data.status !== 'all') params.push(`status=${encodeURIComponent(data.status)}`);
    return `?/${action}&${params.join('&')}`;
  }

  function historyScope(chore: PageData['days'][number]['children'][number]['chores'][number]) {
    if (chore.status === 'pending_verification') return 'review';
    if (chore.status === 'needs_rework') return 'rework';
    if (chore.status === 'verified') return 'verified';
    if (chore.dueDate < data.today) return 'overdue';
    if (chore.dueDate === data.today) return 'today';
    return chore.dueDate <= addCalendarDays(data.today, 7) ? 'upcoming' : 'later';
  }

  const statusText = (chore: PageData['days'][number]['children'][number]['chores'][number]) => {
    if (chore.status === 'todo') return chore.dueDate < data.today ? 'Overdue' : 'To do';
    if (chore.status === 'pending_verification') return 'Waiting for parent verification';
    if (chore.status === 'needs_rework') return 'Needs rework';
    return 'Verified';
  };
</script>

<svelte:head><title>Chore week · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Chore week"
    description="See every child’s chores for one week, then add a one-time chore where it belongs."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Chore management">
        <a href={resolve('/chores/week')} class={segmentedTabClasses(true)} aria-current="page">Chore week</a>
        <a href={resolve('/verify')} class={segmentedTabClasses(false)}>Review chores</a>
        <a href={resolve('/chores/history?scope=verified')} class={segmentedTabClasses(false)}>Chore history</a>
        <a href={resolve('/chores/series')} class={segmentedTabClasses(false)}>Recurring schedules</a>
        <a href={resolve('/chores/recovery')} class={segmentedTabClasses(false)}>Missed dates</a>
      </SegmentedNav>
    {/snippet}
    {#snippet actions()}
      <a href={resolve(`/chores/week/again?date=${encodeURIComponent(data.focusDate)}`)} class={buttonClasses('soft', 'md')}>
        <Icon name="repeat" class="h-4 w-4 shrink-0" />
        Assign a recent chore again
      </a>
    {/snippet}
  </PageHeader>

  <section aria-label="Week controls and filters" class={`${cardClasses('default', 'compact')} mt-6 space-y-4`}>
    <div class="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div class="space-y-2.5">
        <p class="text-lg font-bold tracking-tight text-stone-950" aria-live="polite">{data.weekLabel}</p>
        <nav
          aria-label="Chore week"
          class="inline-flex flex-wrap items-center gap-1 rounded-xl border border-stone-200/90 bg-stone-100/80 p-1"
        >
          <a
            href={resolve(`/chores/week?${weekQuery({ week: data.previousWeek })}`)}
            class="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-white hover:text-stone-950"
          >
            <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
            Previous week
          </a>
          <a
            href={resolve(`/chores/week?${weekQuery({ week: data.currentWeek })}`)}
            class="inline-flex min-h-9 items-center rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-teal-900 shadow-2xs transition-colors hover:bg-teal-50/70"
          >
            This week
          </a>
          <a
            href={resolve(`/chores/week?${weekQuery({ week: data.nextWeek })}`)}
            class="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-white hover:text-stone-950"
          >
            Next week
            <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
          </a>
        </nav>
      </div>

      <form
        method="GET"
        action={resolve('/chores/week')}
        class="flex flex-wrap items-end gap-2.5"
        aria-label="Jump to a chore week"
      >
        <label class="block">
          <span class="block text-xs font-semibold tracking-wide text-stone-600">Jump to a date</span>
          <input
            name="date"
            type="date"
            required
            defaultValue={data.focusDate}
            class={`${inputClasses()} mt-1 w-auto min-w-44`}
          />
        </label>
        {#if data.childId}<input type="hidden" name="child" value={data.childId} />{/if}
        {#if data.status !== 'all'}<input type="hidden" name="status" value={data.status} />{/if}
        <button class={buttonClasses('secondary', 'md')}>Show week</button>
      </form>
    </div>

    <div class="space-y-3 border-t border-stone-200/80 pt-3.5">
      <div class="space-y-1.5">
        <p class="text-xs font-semibold tracking-wider text-stone-500 uppercase">Child</p>
        <nav aria-label="Filter by child" class="flex flex-wrap gap-2">
          <a
            href={resolve(`/chores/week?${weekQuery({ child: '' })}`)}
            class={chipClasses(!data.childId)}
            aria-current={!data.childId ? 'page' : undefined}
          >
            All children ({totalInWeek})
          </a>
          {#each data.children as child (child.id)}
            <a
              href={resolve(`/chores/week?${weekQuery({ child: child.id })}`)}
              class={chipClasses(data.childId === child.id)}
              aria-current={data.childId === child.id ? 'page' : undefined}
            >
              {child.name} ({child.total})
            </a>
          {/each}
        </nav>
      </div>

      <div class="space-y-1.5">
        <p class="text-xs font-semibold tracking-wider text-stone-500 uppercase">Status</p>
        <nav aria-label="Filter by chore status" class="flex flex-wrap gap-2">
          {#each statusOrder as status (status)}
            <a
              href={resolve(`/chores/week?${weekQuery({ status })}`)}
              class={chipClasses(data.status === status)}
              aria-current={data.status === status ? 'page' : undefined}
            >
              {statusLabels[status]} ({status === 'all' ? totalInWeek : data.counts[status]})
            </a>
          {/each}
        </nav>
      </div>
    </div>
  </section>

  {#if data.notice === 'created'}
    <p role="status" class={`${noticeClasses('status')} mt-4`}>Chore added. It appears on its scheduled day below.</p>
  {/if}
  {#if data.notice === 'reused'}
    <p role="status" class={`${noticeClasses('status')} mt-4`}>
      {data.reusedCount} {data.reusedCount === 1 ? 'chore was' : 'chores were'} assigned. Each child has a separate to-do chore.
    </p>
  {/if}
  {#if data.notice === 'updated'}
    <p role="status" class={`${noticeClasses('status')} mt-4`}>Chore updated. The week shows the corrected assignment.</p>
  {/if}
  {#if data.notice === 'cancelled'}
    <p role="status" class={`${noticeClasses('status')} mt-4`}>Chore cancelled. It no longer appears in the week.</p>
  {/if}
  {#if form?.message}
    <p role="alert" class={`${noticeClasses('alert')} mt-4`}>{form.message}</p>
  {/if}
  {#if data.truncated}
    <p class={`${noticeClasses('warning')} mt-4`}>
      This week has more than 500 chores, so this view shows the first 500. Use a filter to narrow it.
    </p>
  {/if}

  <div id="add-chore" class="mt-5">
    <Disclosure class={cardClasses('default', 'compact')} expanded={data.addOpen || !!createError}>
      <summary class="text-base font-bold text-stone-950">Add a chore for this week</summary>
      {#if data.children.length}
        <p class="mt-3 text-sm text-stone-600">
          This creates one one-time chore. It starts as To do and earns nothing until a parent verifies completed work.
        </p>
        <form
          method="POST"
          action={`?/create&week=${encodeURIComponent(data.start)}&date=${encodeURIComponent(data.focusDate)}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}${data.status !== 'all' ? `&status=${encodeURIComponent(data.status)}` : ''}`}
          aria-label="Add a chore for this week"
          class="mt-4 grid gap-4 sm:grid-cols-2"
        >
          <label class="block">
            Chore title
            <input
              name="title"
              required
              maxlength="120"
              defaultValue={createError?.title ?? ''}
              class={`${inputClasses()} mt-1`}
            />
          </label>
          <label class="block">
            Assigned child
            <select name="assignee" class={`${inputClasses()} mt-1`}>
              {#each data.children as child (child.id)}
                <option value={child.id} selected={child.id === (createError?.assignee ?? data.children[0].id)}>
                  {child.name}
                </option>
              {/each}
            </select>
          </label>
          <label class="block sm:col-span-2">
            Description (optional)
            <textarea
              name="description"
              aria-label="Description (optional)"
              maxlength="1000"
              rows="3"
              bind:value={createDescription}
              class={`${inputClasses()} mt-1 min-h-20 resize-y`}
            ></textarea>
          </label>
          <label class="block">
            Due date
            <input
              name="dueDate"
              type="date"
              required
              defaultValue={createError?.dueDate ?? data.focusDate}
              class={`${inputClasses()} mt-1`}
            />
          </label>
          <label class="block">
            Reward in dollars
            <input
              name="reward"
              type="number"
              min="0"
              max="1000000"
              step="0.01"
              defaultValue={createError?.reward ?? ''}
              class={`${inputClasses()} mt-1`}
            />
          </label>
          <label
            class="flex cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5 sm:col-span-2"
          >
            <input type="checkbox" name="shared" value="yes" defaultChecked={createError?.shared ?? false} class="h-5 w-5" />
            <span>Share on family display</span>
          </label>
          <div class="sm:col-span-2">
            <button class={buttonClasses('primary', 'md')}>Add chore</button>
          </div>
        </form>
      {:else}
        <p class="mt-3 text-sm text-stone-600">Add a child account before assigning a chore.</p>
      {/if}
    </Disclosure>
  </div>

  {#if data.total === 0}
    <section aria-label="Empty chore week" class="mt-6">
      {#if totalInWeek === 0}
        <EmptyState
          icon="check-circle"
          title="No chores planned for this week"
          description="Give everyone a clear start by adding the first chore to a day."
        >
          {#snippet actions()}
            <a href={resolve(`/chores/week?${weekQuery({ add: true })}`)} class={buttonClasses('primary', 'md')}>
              Add the first chore
            </a>
            <a href={resolve(`/chores/week/again?date=${encodeURIComponent(data.focusDate)}`)} class={buttonClasses('soft', 'md')}>
              Assign a recent chore instead
            </a>
          {/snippet}
        </EmptyState>
      {:else}
        <EmptyState
          icon="search"
          title="No chores match these filters"
          description={`There are ${totalInWeek} ${totalInWeek === 1 ? 'chore' : 'chores'} in this week.`}
        >
          {#snippet actions()}
            <a href={resolve(`/chores/week?${weekQuery({ child: '', status: 'all' })}`)} class={buttonClasses('secondary', 'md')}>
              Show all chores this week
            </a>
          {/snippet}
        </EmptyState>
      {/if}
    </section>
  {:else}
    <section aria-label="Chores by day" class="mt-6 space-y-3.5">
      {#each data.days as day (day.date)}
        {#if day.children.length === 0}
          <section
            aria-label={`Chores for ${day.date}`}
            class={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors ${day.isToday ? 'border-teal-300/80 bg-teal-50/45' : 'border-stone-200/80 bg-white/75'}`}
          >
            <div class="flex flex-wrap items-center gap-2.5">
              <h2 class="text-base font-bold text-stone-800">{day.label}</h2>
              {#if day.isToday}<Badge tone="primary">Today</Badge>{/if}
              <span class="text-xs text-stone-500">No chores assigned for this day.</span>
            </div>
            <a
              href={resolve(`/chores/week?${weekQuery({ date: day.date, add: true })}`)}
              aria-label={`Add a chore for ${day.date}`}
              class={buttonClasses('soft', 'sm')}
            >
              <Icon name="plus" class="h-3.5 w-3.5 shrink-0" />
              Add a chore
            </a>
          </section>
        {:else}
          <section
            aria-label={`Chores for ${day.date}`}
            class={`${cardClasses('default', 'default')} ${day.isToday ? 'ring-1 ring-teal-600/25' : ''}`.trim()}
          >
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div class="flex flex-wrap items-center gap-2.5">
                <h2 class="text-xl font-bold text-stone-950">{day.label}</h2>
                {#if day.isToday}<Badge tone="primary">Today</Badge>{/if}
              </div>
              <a
                href={resolve(`/chores/week?${weekQuery({ date: day.date, add: true })}`)}
                aria-label={`Add a chore for ${day.date}`}
                class={buttonClasses('soft', 'sm')}
              >
                <Icon name="plus" class="h-3.5 w-3.5 shrink-0" />
                Add a chore
              </a>
            </div>

            <div class="mt-4 space-y-5">
              {#each day.children as child (child.id)}
                <div class="border-t border-stone-200/80 pt-4">
                  <div class="flex items-center gap-2">
                    <h3 class="text-base font-bold text-stone-900">{child.name}</h3>
                    <span class="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-600">
                      {child.chores.length}
                    </span>
                  </div>
                  <ul class="mt-3 grid gap-3">
                    {#each child.chores as chore (chore.id)}
                      {@const rejected = editError?.id === chore.id ? editError : undefined}
                      {@const cancelRejected = cancelError?.id === chore.id ? cancelError : undefined}
                      {@const statusInfo = choreStatusBadge(chore.status, chore.dueDate < data.today)}
                      <li>
                        <article
                          aria-label={`${chore.title} for ${chore.childName}`}
                          class="rounded-xl border border-stone-200/85 bg-stone-50/60 p-4 transition-colors hover:border-stone-300/90"
                        >
                          <div class="flex flex-wrap items-start justify-between gap-2">
                            <h4 class="text-base font-bold text-stone-950">{chore.title}</h4>
                            <div class="flex flex-wrap items-center gap-1.5">
                              <Badge tone={statusInfo.tone}>{statusText(chore)}</Badge>
                              <Badge tone={chore.rewardCents ? 'primary' : 'neutral'}>{money(chore.rewardCents)}</Badge>
                            </div>
                          </div>

                          {#if chore.description}
                            <p class="mt-1.5 text-sm leading-relaxed text-stone-700">{chore.description}</p>
                          {/if}

                          {#if chore.status === 'needs_rework' && chore.reworkReason}
                            <p class="mt-2 rounded-lg border border-rose-200/80 bg-rose-50/80 px-3 py-2 text-sm text-rose-950">
                              {chore.reworkReason}
                            </p>
                          {/if}

                          <p class="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-600">
                            <span>{chore.childName}</span>
                            <span aria-hidden="true">·</span>
                            <span>Due <time datetime={chore.dueDate}>{formatShortDate(chore.dueDate)}</time></span>
                            <span aria-hidden="true">·</span>
                            <span class="inline-flex items-center gap-1">
                              {#if chore.isRecurring}<Icon name="repeat" class="h-3.5 w-3.5 text-teal-700" />{/if}
                              {chore.isRecurring ? 'Repeating chore' : 'One-time chore'}
                            </span>
                          </p>

                          <div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
                            {#if chore.status === 'pending_verification'}
                              <a href={resolve('/verify')} class={buttonClasses('soft', 'sm')}>Review this chore</a>
                            {/if}
                            {#if chore.isRecurring && chore.seriesId}
                              <a
                                href={resolve(`/chores/series?focus=${encodeURIComponent(chore.seriesId)}#series-${chore.seriesId}`)}
                                class={buttonClasses('ghost', 'sm')}
                              >
                                Manage repeating schedule
                              </a>
                            {/if}
                            <a
                              href={resolve(`/chores/history?scope=${historyScope(chore)}&child=${encodeURIComponent(chore.assigneeId)}`)}
                              class={buttonClasses('ghost', 'sm')}
                            >
                              View in history
                            </a>
                          </div>

                          {#if chore.status === 'todo' && !chore.isRecurring}
                            <div class="mt-3.5 space-y-2 border-t border-stone-200/80 pt-3">
                              <details
                                class="hub-disclosure rounded-xl border border-stone-200/80 bg-white px-3.5 py-2.5"
                                {...rejected ? { open: true } : {}}
                              >
                                <summary class="text-sm font-semibold text-stone-800">Edit chore</summary>
                                <form
                                  method="POST"
                                  action={actionUrl('edit')}
                                  aria-label={`Edit ${chore.title}`}
                                  class="mt-3 grid gap-3 sm:grid-cols-2"
                                >
                                  <input type="hidden" name="id" value={chore.id} />
                                  <input type="hidden" name="updatedAt" value={rejected?.updatedAt ?? chore.updatedAt} />
                                  <label class="block">
                                    Chore title
                                    <input
                                      name="title"
                                      required
                                      maxlength="120"
                                      defaultValue={rejected?.title ?? chore.title}
                                      class={`${inputClasses()} mt-1`}
                                    />
                                  </label>
                                  <label class="block">
                                    Assigned child
                                    <select name="assignee" class={`${inputClasses()} mt-1`}>
                                      {#each data.children as optionChild (optionChild.id)}
                                        <option
                                          value={optionChild.id}
                                          selected={optionChild.id === (rejected?.assignee ?? chore.assigneeId)}
                                        >
                                          {optionChild.name}
                                        </option>
                                      {/each}
                                    </select>
                                  </label>
                                  <label class="block sm:col-span-2">
                                    Description (optional)
                                    <ChoreDescriptionField initial={rejected?.description ?? chore.description ?? ''} />
                                  </label>
                                  <label class="block">
                                    Due date
                                    <input
                                      name="dueDate"
                                      type="date"
                                      required
                                      defaultValue={rejected?.dueDate ?? chore.dueDate}
                                      class={`${inputClasses()} mt-1`}
                                    />
                                  </label>
                                  <label class="block">
                                    Reward in dollars
                                    <input
                                      name="reward"
                                      type="number"
                                      min="0"
                                      max="1000000"
                                      step="0.01"
                                      defaultValue={rejected
                                        ? rejected.reward
                                        : chore.rewardCents === null
                                          ? ''
                                          : (chore.rewardCents / 100).toFixed(2)}
                                      class={`${inputClasses()} mt-1`}
                                    />
                                  </label>
                                  <input type="hidden" name="sharedField" value="1" />
                                  <label
                                    class="flex cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5 sm:col-span-2"
                                  >
                                    <input
                                      type="checkbox"
                                      name="shared"
                                      value="yes"
                                      defaultChecked={rejected?.shared ?? chore.shared ?? false}
                                      class="h-5 w-5"
                                    />
                                    <span>Share on family display</span>
                                  </label>
                                  <div class="sm:col-span-2">
                                    <button class={buttonClasses('primary', 'md')}>Save changes</button>
                                  </div>
                                </form>
                              </details>

                              <details
                                class="hub-disclosure rounded-xl border border-stone-200/80 bg-white px-3.5 py-2.5"
                                {...cancelRejected ? { open: true } : {}}
                              >
                                <summary class="text-sm font-semibold text-rose-800">Cancel chore…</summary>
                                <p class="mt-2 text-sm text-stone-600">
                                  This removes the chore from the week and it cannot be undone. Its record is kept for history; no reward is created.
                                </p>
                                <form
                                  method="POST"
                                  action={actionUrl('cancel')}
                                  aria-label={`Cancel ${chore.title}`}
                                  class="mt-3 grid gap-3"
                                >
                                  <input type="hidden" name="id" value={chore.id} />
                                  <input
                                    type="hidden"
                                    name="updatedAt"
                                    value={cancelRejected?.updatedAt ?? chore.updatedAt}
                                  />
                                  <label class="flex cursor-pointer items-center gap-3 text-sm text-stone-800">
                                    <input name="confirm" type="checkbox" value="yes" required class="h-5 w-5" />
                                    <span>I understand this chore will be cancelled</span>
                                  </label>
                                  <div>
                                    <button class={buttonClasses('danger', 'md')}>Cancel this chore</button>
                                  </div>
                                </form>
                              </details>
                            </div>
                          {/if}
                        </article>
                      </li>
                    {/each}
                  </ul>
                </div>
              {/each}
            </div>
          </section>
        {/if}
      {/each}
    </section>
  {/if}
</main>
