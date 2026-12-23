<script lang="ts">
  import { resolve } from '$app/paths';
  import EventForm from './EventForm.svelte';
  import InboxForm from './InboxForm.svelte';
  import Disclosure from './Disclosure.svelte';
  import EventCard from './EventCard.svelte';
  import Badge from '../../lib/ui/Badge.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../lib/ui/SegmentedNav.svelte';
  import {
    buttonClasses,
    cardClasses,
    chipClasses,
    inputClasses,
    segmentedTabClasses
  } from '../../lib/ui/styles';
  import { shiftDate, viewHeading } from '../../lib/calendar/navigation';
  import { groupByDate, memberColorMap, monthGrid, monthPreviewLimit } from '../../lib/calendar/presentation';
  import type { PageData } from './$types';
  import type { EventInput } from '../../lib/server/calendar';

  type FormResult = {
    message: string;
    eventError?: { id: string; inbox: string; input: EventInput };
    inboxError?: { id: string; input: { title: string; description: string; ownerId: string } };
  };

  const notices: Record<string, string> = {
    'event-saved': 'Event saved.',
    'event-cancelled': 'Event cancelled.',
    'inbox-added': 'Item added.',
    'inbox-saved': 'Item saved.',
    'inbox-archived': 'Item archived.'
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let selectedDate = $derived(data.date);
  let eventError = $derived(form?.eventError);
  let inboxError = $derived(form?.inboxError);
  let previousDate = $derived(shiftDate(data.date, data.view, -1));
  let nextDate = $derived(shiftDate(data.date, data.view, 1));
  let groups = $derived(groupByDate(data.start, data.end, data.events));
  let weeks = $derived(monthGrid(data.start, data.end, data.events));
  let hasEvents = $derived(data.events.length > 0);
  let memberColors = $derived(memberColorMap(data.members));
  let memberSuffix = $derived(data.selectedMember ? `&member=${encodeURIComponent(data.selectedMember)}` : '');
  let preparationContext = $derived(
    data.selectedMember
      ? new URLSearchParams({ date: data.date, view: data.view, member: data.selectedMember }).toString()
      : new URLSearchParams({ date: data.date, view: data.view }).toString()
  );
  const calendarHref = (date: string, view: string, member: string | null = data.selectedMember): `/calendar?${string}` =>
    `/calendar?date=${encodeURIComponent(date)}&view=${view}${member ? `&member=${encodeURIComponent(member)}` : ''}`;
  const action = (name: string) => `?/${name}&date=${data.date}&view=${data.view}${memberSuffix}`;
  const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
</script>

<svelte:head><title>Family calendar · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  {#if data.role === 'parent'}
    <PageHeader title="Family calendar" description={`Times are shown in ${data.timezone}.`}>
      {#snippet subnav()}
        <SegmentedNav ariaLabel="Calendar sections">
          <a href={resolve(calendarHref(data.date, data.view))} aria-current="page" class={segmentedTabClasses(true)}>Family calendar</a>
          <a href={resolve(`/calendar/import?date=${encodeURIComponent(data.date)}&view=${data.view}`)} class={segmentedTabClasses(false)}>Import calendar (.ics)</a>
          <a href={resolve('/calendar/feeds')} class={segmentedTabClasses(false)}>Feeds &amp; sync</a>
        </SegmentedNav>
      {/snippet}
    </PageHeader>
  {:else}
    <PageHeader title="Family calendar" description={`Times are shown in ${data.timezone}.`} />
  {/if}

  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {:else if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status" class="mt-5">
      {notices[data.notice]}{#if data.notice === 'event-saved' && data.savedElsewhere} It is not in this view. <a href={resolve(calendarHref(data.savedElsewhere, data.view))} class="font-semibold underline underline-offset-2">Go to {viewHeading(data.savedElsewhere, 'day')}</a>{/if}
    </Notice>
  {:else if data.importSummary}
    <Notice tone="status" class="mt-5">
      Imported {data.importSummary.added} {data.importSummary.added === 1 ? 'event' : 'events'}{data.importSummary.skipped ? ` (${data.importSummary.skipped} skipped)` : ''}.
    </Notice>
  {/if}

  <section aria-label="Calendar controls" class={`${cardClasses('default', 'compact')} mt-6 space-y-4`}>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800 sm:inline-flex" aria-hidden="true">
          <Icon name="calendar" class="h-4.5 w-4.5" />
        </span>
        <h2 class="min-w-0 text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">{data.heading}</h2>
      </div>

      <nav aria-label="Calendar navigation" class="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-stone-200/90 bg-stone-100/80 p-1">
        <a
          href={resolve(calendarHref(previousDate, data.view))}
          rel="prev"
          aria-label={`Previous ${data.view}`}
          class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-white hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
          <span>Previous</span>
        </a>
        <a
          href={resolve(calendarHref(data.today, data.view))}
          class="inline-flex min-h-9 items-center rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-teal-900 shadow-2xs transition-colors hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          Today
        </a>
        <a
          href={resolve(calendarHref(nextDate, data.view))}
          rel="next"
          aria-label={`Next ${data.view}`}
          class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-white hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <span>Next</span>
          <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
        </a>
      </nav>
    </div>

    <form method="GET" class="grid grid-cols-1 gap-3 border-t border-stone-200/80 pt-4 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end">
      <label class="block min-w-0">
        <span class="block text-xs font-semibold tracking-wide text-stone-600 uppercase">Choose date</span>
        <input type="date" name="date" bind:value={selectedDate} class={`${inputClasses()} mt-1`} />
      </label>
      <label class="block min-w-0">
        <span class="block text-xs font-semibold tracking-wide text-stone-600 uppercase">View</span>
        <select name="view" class={`${inputClasses()} mt-1`}>
          <option value="day" selected={data.view === 'day'}>Day</option>
          <option value="week" selected={data.view === 'week'}>Week</option>
          <option value="month" selected={data.view === 'month'}>Month</option>
        </select>
      </label>
      {#if data.selectedMember}<input type="hidden" name="member" value={data.selectedMember} />{/if}
      <button class={`${buttonClasses('soft', 'md')} w-full sm:w-auto`}>Show calendar</button>
    </form>

    {#if data.members.length > 0}
      <nav aria-label="Filter by family member" class="flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-3.5">
        <a
          href={resolve(calendarHref(data.date, data.view, null))}
          aria-current={!data.selectedMember ? 'true' : undefined}
          class={chipClasses(!data.selectedMember)}
        >
          All family
        </a>
        {#each data.members as member (member.id)}
          {@const color = memberColors.get(member.id)}
          {@const active = data.selectedMember === member.id}
          <a
            href={resolve(calendarHref(data.date, data.view, member.id))}
            aria-current={active ? 'true' : undefined}
            class={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${active ? `${color?.activeChip ?? 'border-teal-700 bg-teal-700 text-white'} shadow-2xs` : 'border-stone-300/90 bg-white text-stone-700 hover:border-stone-400 hover:bg-stone-50 hover:text-stone-950'}`}
          >
            <span aria-hidden="true" class={`h-2.5 w-2.5 shrink-0 rounded-full ${active ? 'bg-white' : (color?.dot ?? 'bg-stone-500')}`}></span>
            {member.name}
          </a>
        {/each}
      </nav>
    {/if}
  </section>

  {#if data.view === 'day'}
    <div class="mt-6">
      {#if !hasEvents}
        <EmptyState icon="calendar" description="Nothing scheduled for this date." compact />
      {:else}
        <div class="grid gap-4">
          {#each data.events as event (`${event.id}-${event.date}`)}
            <EventCard {event} members={data.members} {memberColors} role={data.role} error={eventError} {action} {preparationContext} titleAs="h3" />
          {/each}
        </div>
      {/if}
    </div>
  {:else if data.view === 'week'}
    <div class="mt-6 space-y-6">
      {#each groups as group (group.date)}
        {@const isToday = group.date === data.today}
        <section
          aria-labelledby={`day-${group.date}`}
          class={`rounded-2xl border p-4 sm:p-5 ${isToday ? 'border-teal-300/90 bg-teal-50/40' : 'border-stone-200/80 bg-stone-50/50'}`}
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <h3 id={`day-${group.date}`} class="text-base font-bold text-stone-950 sm:text-lg">{viewHeading(group.date, 'day')}</h3>
              {#if isToday}
                <Badge tone="primary">Today</Badge>
              {/if}
            </div>
            {#if group.events.length}
              <span class="text-xs font-semibold text-stone-500">{group.events.length} {group.events.length === 1 ? 'event' : 'events'}</span>
            {/if}
          </div>

          {#if !group.events.length}
            <p class="mt-2 text-sm text-stone-500">No events.</p>
          {:else}
            <div class="mt-3 grid gap-4 md:grid-cols-2">
              {#each group.events as event (`${event.id}-${event.date}`)}
                <EventCard {event} members={data.members} {memberColors} role={data.role} error={eventError} {action} {preparationContext} titleAs="h4" />
              {/each}
            </div>
          {/if}
        </section>
      {/each}
    </div>
  {:else}
    <div class="mt-6">
      <div class="lg:overflow-hidden lg:rounded-2xl lg:border lg:border-stone-200/90 lg:bg-stone-200/80 lg:shadow-[var(--shadow-card)]">
        <div aria-hidden="true" class="hidden lg:grid lg:grid-cols-7 lg:gap-px lg:border-b lg:border-stone-200/90 lg:bg-stone-100">
          {#each weekdayLabels as label (label)}
            <div class="bg-stone-100/95 px-2.5 py-2 text-center text-xs font-semibold tracking-wider text-stone-600 uppercase">{label}</div>
          {/each}
        </div>
        <div class="grid grid-cols-1 gap-3 lg:grid-cols-7 lg:gap-px">
          {#each weeks as week, weekIndex (weekIndex)}
            {#each week as cell, cellIndex (cell?.date ?? `pad-${weekIndex}-${cellIndex}`)}
              {#if !cell}
                <div aria-hidden="true" class="hidden lg:block lg:min-h-32 lg:bg-stone-50/75"></div>
              {:else}
                {@const isToday = cell.date === data.today}
                <div
                  class={`min-w-0 rounded-2xl border p-4 shadow-[var(--shadow-card)] lg:block lg:min-h-32 lg:rounded-none lg:border-0 lg:p-2.5 lg:shadow-none ${isToday ? 'border-teal-300 bg-teal-50/45 lg:bg-teal-50/55' : 'border-stone-200/90 bg-white'}`}
                  class:hidden={!cell.events.length}
                >
                  <div class="flex items-center justify-between gap-2">
                    <h3 class="text-sm font-bold">
                      <a
                        href={resolve(calendarHref(cell.date, 'day'))}
                        aria-label={`View ${viewHeading(cell.date, 'day')}`}
                        class={`inline-flex items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${isToday ? 'text-teal-900 lg:h-7 lg:w-7 lg:justify-center lg:rounded-full lg:bg-teal-700 lg:text-white' : 'text-teal-900 hover:text-teal-700 lg:rounded-md lg:px-1.5 lg:py-0.5 lg:text-stone-800 lg:hover:bg-stone-100'}`}
                      >
                        <span class="underline decoration-teal-700/40 underline-offset-2 lg:hidden">{viewHeading(cell.date, 'day')}</span>
                        <span class="hidden lg:inline">{cell.day}</span>
                      </a>
                    </h3>
                    {#if isToday}
                      <span class="lg:hidden"><Badge tone="primary">Today</Badge></span>
                    {/if}
                  </div>
                  {#if cell.events.length}
                    <ul class="mt-2.5 space-y-1.5 lg:mt-1.5 lg:space-y-1">
                      {#each cell.events as event, index (event.id)}
                        <li class={index >= monthPreviewLimit ? 'lg:hidden' : ''}>
                          <a
                            href={resolve(calendarHref(cell.date, 'day'))}
                            class="flex min-h-9 items-center gap-2 rounded-lg bg-stone-50/90 px-2.5 py-1.5 text-sm leading-5 text-stone-900 transition-colors hover:bg-teal-50/80 lg:min-h-0 lg:truncate lg:rounded-md lg:bg-transparent lg:px-1.5 lg:py-0.5 lg:text-xs"
                          >
                            {#if event.participants.length}
                              {@const dotColor = memberColors.get(event.participants[0])?.dot}
                              <span aria-hidden="true" class={`h-2 w-2 shrink-0 rounded-full ${dotColor ?? 'bg-stone-400'}`}></span>
                            {:else}
                              <span aria-hidden="true" class="h-2 w-2 shrink-0 rounded-full bg-teal-600/70"></span>
                            {/if}
                            <span class="min-w-0 truncate">
                              <span class="font-semibold text-teal-900">{event.allDay ? 'All day' : event.startTime}</span> {event.title}
                            </span>
                          </a>
                        </li>
                      {/each}
                    </ul>
                    {#if cell.hiddenCount > 0}
                      <a
                        href={resolve(calendarHref(cell.date, 'day'))}
                        aria-label={`+${cell.hiddenCount} more events on ${viewHeading(cell.date, 'day')}`}
                        class="mt-1.5 hidden rounded-md px-1.5 py-0.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 hover:underline lg:inline-block"
                      >
                        +{cell.hiddenCount} more
                      </a>
                    {/if}
                  {:else}
                    <p class="mt-2 hidden text-xs text-stone-400 lg:block">No events</p>
                  {/if}
                </div>
              {/if}
            {/each}
          {/each}
        </div>
      </div>
      {#if !hasEvents}
        <div class="mt-4 lg:hidden">
          <EmptyState icon="calendar" description="Nothing scheduled this month." compact />
        </div>
      {/if}
    </div>
  {/if}

  {#if data.role === 'parent'}
    <Disclosure class={`mt-6 ${cardClasses('default', 'default')}`} expanded={!!eventError && !eventError.id && !eventError.inbox}>
      <summary class="text-lg font-bold tracking-tight text-stone-950">Add an event</summary>
      <EventForm initial={eventError && !eventError.id && !eventError.inbox ? eventError.input : { date: data.date }} members={data.members} button="Save event" action={action('saveEvent')} />
    </Disclosure>
  {/if}

  <section aria-labelledby="to-schedule-heading" class="mt-10 border-t border-stone-200/80 pt-8">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <div>
        <h2 id="to-schedule-heading" class="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">To schedule</h2>
        <p class="mt-1 text-sm text-stone-600">Plans waiting for a date.</p>
      </div>
      {#if data.inbox.length}
        <Badge tone="neutral">{data.inbox.length} {data.inbox.length === 1 ? 'item' : 'items'}</Badge>
      {/if}
    </div>

    {#if !data.inbox.length}
      <EmptyState icon="clock" description="No plans waiting to be scheduled." compact class="mt-4" />
    {:else}
      <div class="mt-4 grid gap-4">
        {#each data.inbox as item (item.id)}
          {@const ownerName = item.ownerId ? data.members.find(member => member.id === item.ownerId)?.name : undefined}
          {@const ownerColor = item.ownerId ? memberColors.get(item.ownerId) : undefined}
          <article class={cardClasses('default', 'default')}>
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0 flex-1">
                <h3 class="break-words text-base font-bold text-stone-950 sm:text-lg">{item.title}</h3>
                {#if item.description}
                  <p class="mt-1.5 break-words text-sm leading-relaxed text-stone-700">{item.description}</p>
                {/if}
              </div>
              {#if ownerName}
                <p class={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ownerColor?.badge ?? 'border border-stone-200 bg-stone-100 text-stone-700'}`}>
                  <span aria-hidden="true" class={`h-2 w-2 rounded-full ${ownerColor?.dot ?? 'bg-stone-500'}`}></span>
                  Owner: {ownerName}
                </p>
              {/if}
            </div>

            {#if data.role === 'parent'}
              <div class="mt-4 space-y-2.5 border-t border-stone-200/80 pt-3.5">
                <Disclosure class="rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5" expanded={inboxError?.id === item.id}>
                  <summary class="text-sm font-semibold text-stone-800">Edit item</summary>
                  <InboxForm item={inboxError?.id === item.id ? { ...inboxError.input, id: item.id } : item} members={data.members} button="Save item" action={action('addInbox')} />
                </Disclosure>
                <Disclosure class="rounded-xl border border-teal-200/75 bg-teal-50/45 px-3.5 py-2.5" expanded={eventError?.inbox === item.id}>
                  <summary class="text-sm font-semibold text-teal-950">Schedule this</summary>
                  <EventForm initial={eventError?.inbox === item.id ? { ...eventError.input, inbox: item.id } : { inbox: item.id, title: item.title, description: item.description, date: data.date, participants: item.ownerId ? [item.ownerId] : [] }} members={data.members} button="Schedule event" action={action('saveEvent')} />
                </Disclosure>
                <form method="POST" action={action('archive')} class="pt-0.5">
                  <input type="hidden" name="id" value={item.id} />
                  <button class={buttonClasses('ghost', 'sm')}>Archive item</button>
                </form>
              </div>
            {/if}
          </article>
        {/each}
      </div>
    {/if}

    {#if data.role === 'parent'}
      <Disclosure class={`mt-4 ${cardClasses('default', 'default')}`} expanded={!!inboxError && !inboxError.id}>
        <summary class="text-base font-bold text-stone-950">Add to the inbox</summary>
        <InboxForm item={inboxError && !inboxError.id ? inboxError.input : {}} members={data.members} button="Add item" action={action('addInbox')} />
      </Disclosure>
    {/if}
  </section>
</main>
