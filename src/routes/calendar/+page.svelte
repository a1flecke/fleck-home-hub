<script lang="ts">
  import { resolve } from '$app/paths';
  import EventForm from './EventForm.svelte';
  import InboxForm from './InboxForm.svelte';
  import Disclosure from './Disclosure.svelte';
  import EventCard from './EventCard.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../lib/ui/SegmentedNav.svelte';
  import { segmentedTabClasses } from '../../lib/ui/styles';
  import { shiftDate, viewHeading } from '../../lib/calendar/navigation';
  import { groupByDate, memberColorMap, monthGrid, monthPreviewLimit } from '../../lib/calendar/presentation';
  import type { PageData } from './$types';
  import type { EventInput } from '../../lib/server/calendar';
  type FormResult = { message: string; eventError?: { id: string; inbox: string; input: EventInput }; inboxError?: { id: string; input: { title: string; description: string; ownerId: string } } };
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
<main class="mx-auto max-w-4xl px-5 py-8">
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
  {#if form?.message}<p role="alert" class="mt-4 rounded-xl bg-rose-50 p-4">{form.message}</p>{:else if data.notice && Object.hasOwn(notices, data.notice)}<p role="status" class="mt-4 rounded-xl bg-teal-50 p-4 text-teal-900">{notices[data.notice]}{#if data.notice === 'event-saved' && data.savedElsewhere} It is not in this view. <a href={resolve(calendarHref(data.savedElsewhere, data.view))} class="font-semibold underline">Go to {viewHeading(data.savedElsewhere, 'day')}</a>{/if}</p>{:else if data.importSummary}<p role="status" class="mt-4 rounded-xl bg-teal-50 p-4 text-teal-900">Imported {data.importSummary.added} {data.importSummary.added === 1 ? 'event' : 'events'}{data.importSummary.skipped ? ` (${data.importSummary.skipped} skipped)` : ''}.</p>{/if}
  <nav aria-label="Calendar navigation" class="mt-6 flex flex-wrap items-center gap-2">
    <a href={resolve(calendarHref(previousDate, data.view))} rel="prev" aria-label={`Previous ${data.view}`} class="rounded-xl border border-teal-700 px-4 py-3">Previous</a>
    <a href={resolve(calendarHref(data.today, data.view))} class="rounded-xl border border-teal-700 px-4 py-3">Today</a>
    <a href={resolve(calendarHref(nextDate, data.view))} rel="next" aria-label={`Next ${data.view}`} class="rounded-xl border border-teal-700 px-4 py-3">Next</a>
  </nav>
  <h2 class="mt-4 text-xl font-bold">{data.heading}</h2>
  <form method="GET" class="mt-6 flex flex-wrap items-end gap-3">
    <label>Choose date<input type="date" name="date" bind:value={selectedDate} class="mt-1 block rounded-lg border p-3" /></label>
    <label>View<select name="view" class="mt-1 block rounded-lg border p-3"><option value="day" selected={data.view === 'day'}>Day</option><option value="week" selected={data.view === 'week'}>Week</option><option value="month" selected={data.view === 'month'}>Month</option></select></label>
    {#if data.selectedMember}<input type="hidden" name="member" value={data.selectedMember} />{/if}
    <button class="rounded-xl border border-teal-700 px-4 py-3">Show calendar</button>
  </form>
  {#if data.members.length > 0}
    <nav aria-label="Filter by family member" class="mt-4 flex flex-wrap items-center gap-2">
      <a
        href={resolve(calendarHref(data.date, data.view, null))}
        aria-current={!data.selectedMember ? 'true' : undefined}
        class={`inline-flex min-h-10 items-center rounded-full border px-3.5 py-1.5 text-sm font-semibold ${!data.selectedMember ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'}`}
      >All family</a>
      {#each data.members as member (member.id)}
        {@const color = memberColors.get(member.id)}
        {@const active = data.selectedMember === member.id}
        <a
          href={resolve(calendarHref(data.date, data.view, member.id))}
          aria-current={active ? 'true' : undefined}
          class={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${active ? (color?.activeChip ?? 'border-teal-700 bg-teal-700 text-white') : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'}`}
        >
          <span aria-hidden="true" class={`h-2.5 w-2.5 rounded-full ${active ? 'bg-white' : (color?.dot ?? 'bg-slate-500')}`}></span>
          {member.name}
        </a>
      {/each}
    </nav>
  {/if}
  {#if data.view === 'day'}
    <div class="mt-6">
      {#if !hasEvents}<p>Nothing scheduled for this date.</p>{/if}
      <div class="grid gap-4">
        {#each data.events as event (`${event.id}-${event.date}`)}
          <EventCard {event} members={data.members} {memberColors} role={data.role} error={eventError} {action} {preparationContext} titleAs="h3" />
        {/each}
      </div>
    </div>
  {:else if data.view === 'week'}
    <div class="mt-6 space-y-6">
      {#each groups as group (group.date)}
        <section aria-labelledby={`day-${group.date}`}>
          <h3 id={`day-${group.date}`} class="text-lg font-bold">{viewHeading(group.date, 'day')}</h3>
          {#if !group.events.length}<p class="mt-2 text-sm">No events.</p>{/if}
          <div class="mt-3 grid gap-4 md:grid-cols-2">
            {#each group.events as event (`${event.id}-${event.date}`)}
              <EventCard {event} members={data.members} {memberColors} role={data.role} error={eventError} {action} {preparationContext} titleAs="h4" />
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {:else}
    <div class="mt-6">
      <div aria-hidden="true" class="hidden lg:grid lg:grid-cols-7 lg:gap-1">
        {#each weekdayLabels as label (label)}<div class="px-2 py-1 text-center text-xs font-semibold uppercase tracking-wide">{label}</div>{/each}
      </div>
      <div class="mt-2 grid grid-cols-1 gap-2 lg:mt-1 lg:grid-cols-7 lg:gap-1">
        {#each weeks as week, weekIndex (weekIndex)}
          {#each week as cell, cellIndex (cell?.date ?? `pad-${weekIndex}-${cellIndex}`)}
            {#if !cell}
              <div aria-hidden="true" class="hidden lg:block lg:min-h-28"></div>
            {:else}
              <div class="rounded-xl bg-white p-4 shadow-sm lg:block lg:min-h-28 lg:rounded-md lg:border lg:border-teal-100 lg:p-2 lg:shadow-none" class:hidden={!cell.events.length}>
                <h3 class="text-sm font-bold"><a href={resolve(calendarHref(cell.date, 'day'))} aria-label={`View ${viewHeading(cell.date, 'day')}`} class="text-teal-800 underline"><span class="lg:hidden">{viewHeading(cell.date, 'day')}</span><span class="hidden lg:inline">{cell.day}</span></a></h3>
                {#if cell.events.length}
                  <ul class="mt-2 space-y-1">
                    {#each cell.events as event, index (event.id)}
                      <li class={index >= monthPreviewLimit ? 'lg:hidden' : ''}>
                        <a href={resolve(calendarHref(cell.date, 'day'))} class="flex items-center gap-1.5 text-sm leading-5 text-teal-900 lg:truncate">
                          {#if event.participants.length}
                            {@const dotColor = memberColors.get(event.participants[0])?.dot}
                            <span aria-hidden="true" class={`h-2 w-2 shrink-0 rounded-full ${dotColor ?? 'bg-slate-400'}`}></span>
                          {/if}
                          <span class="truncate"><span class="font-semibold">{event.allDay ? 'All day' : event.startTime}</span> {event.title}</span>
                        </a>
                      </li>
                    {/each}
                  </ul>
                  {#if cell.hiddenCount > 0}<a href={resolve(calendarHref(cell.date, 'day'))} aria-label={`+${cell.hiddenCount} more events on ${viewHeading(cell.date, 'day')}`} class="mt-2 hidden text-sm font-semibold text-teal-800 underline lg:inline">+{cell.hiddenCount} more</a>{/if}
                {:else}
                  <p class="mt-2 hidden text-xs lg:block">No events</p>
                {/if}
              </div>
            {/if}
          {/each}
        {/each}
      </div>
      {#if !hasEvents}<p class="mt-4 lg:hidden">Nothing scheduled this month.</p>{/if}
    </div>
  {/if}
  {#if data.role === 'parent'}
    <Disclosure class="mt-6 rounded-2xl bg-white p-5 shadow-sm" expanded={!!eventError && !eventError.id && !eventError.inbox}><summary class="cursor-pointer text-xl font-bold">Add an event</summary><EventForm initial={eventError && !eventError.id && !eventError.inbox ? eventError.input : { date: data.date }} members={data.members} button="Save event" action={action('saveEvent')} /></Disclosure>
  {/if}
  <section class="mt-8"><h2 class="text-2xl font-bold">To schedule</h2><p class="mt-2">Plans waiting for a date.</p>
    {#if !data.inbox.length}<p class="mt-3">No plans waiting to be scheduled.</p>{/if}
    {#each data.inbox as item (item.id)}
      {@const ownerName = item.ownerId ? data.members.find(member => member.id === item.ownerId)?.name : undefined}
      <article class="mt-4 rounded-2xl bg-white p-5 shadow-sm"><h3 class="font-bold">{item.title}</h3>{#if item.description}<p>{item.description}</p>{/if}{#if ownerName}<p class="mt-1 text-sm text-slate-700">Owner: {ownerName}</p>{/if}
      {#if data.role === 'parent'}<Disclosure class="mt-3" expanded={inboxError?.id === item.id}><summary class="cursor-pointer font-semibold">Edit item</summary><InboxForm item={inboxError?.id === item.id ? { ...inboxError.input, id: item.id } : item} members={data.members} button="Save item" action={action('addInbox')} /></Disclosure><Disclosure class="mt-3" expanded={eventError?.inbox === item.id}><summary class="cursor-pointer font-semibold">Schedule this</summary><EventForm initial={eventError?.inbox === item.id ? { ...eventError.input, inbox: item.id } : { inbox: item.id, title: item.title, description: item.description, date: data.date, participants: item.ownerId ? [item.ownerId] : [] }} members={data.members} button="Schedule event" action={action('saveEvent')} /></Disclosure><form method="POST" action={action('archive')} class="mt-3"><input type="hidden" name="id" value={item.id} /><button class="rounded-xl border px-4 py-3">Archive item</button></form>{/if}
    </article>{/each}
    {#if data.role === 'parent'}<Disclosure class="mt-4 rounded-2xl bg-white p-5 shadow-sm" expanded={!!inboxError && !inboxError.id}><summary class="cursor-pointer font-bold">Add to the inbox</summary><InboxForm item={inboxError && !inboxError.id ? inboxError.input : {}} members={data.members} button="Add item" action={action('addInbox')} /></Disclosure>{/if}
  </section>
</main>
