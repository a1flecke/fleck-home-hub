<script lang="ts">
  import { summarizeReadiness } from '../../lib/checklists/readiness';
  import { resolve } from '$app/paths';
  import type { PreparationProgress } from '../../lib/server/checklists';
  import Disclosure from './Disclosure.svelte';
  import EventForm from './EventForm.svelte';
  import Badge from '../../lib/ui/Badge.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import { buttonClasses, cardClasses } from '../../lib/ui/styles';
  import { viewHeading } from '../../lib/calendar/navigation';
  import { eventAccentBorder, eventTimeLabel, type MemberColor } from '../../lib/calendar/presentation';
  import { recurrenceLabel, type EventRecurrence } from '../../lib/calendar/recurrence';
  import { formatShortDate } from '../../lib/dates/format';
  import type { EventInput } from '../../lib/server/calendar';

  type Member = { id: string; name: string };
  type Occurrence = {
    id: string;
    title: string;
    date: string;
    seriesDate: string;
    endDate?: string | null;
    spanEndDate?: string | null;
    startTime: string | null;
    endTime: string | null;
    allDay: boolean;
    recurrence: EventRecurrence;
    weekdays: number[];
    participants: string[];
    description: string | null;
    location: string | null;
    shared?: boolean;
    checklists: PreparationProgress[];
  };
  let { event, members, memberColors, role, error, action, preparationContext, titleAs = 'h3' }: {
    event: Occurrence;
    members: Member[];
    memberColors: ReadonlyMap<string, MemberColor>;
    role: 'parent' | 'kid';
    error?: { id: string; inbox: string; input: EventInput & { shared?: boolean } };
    action: (name: string) => string;
    preparationContext: string;
    titleAs?: 'h3' | 'h4';
  } = $props();
  let readiness = $derived(summarizeReadiness(event.checklists));
  let readinessPercent = $derived(readiness.total > 0 ? Math.round((readiness.completed / readiness.total) * 100) : 0);
  let preparationParams = $derived({ eventId: encodeURIComponent(event.id), occurrence: event.date });
  let isRepeating = $derived(event.recurrence !== 'none' || event.weekdays.length > 0);
  let repeatText = $derived(recurrenceLabel(event.recurrence, event.weekdays));
  let isMultiDay = $derived(Boolean(event.spanEndDate && event.spanEndDate > event.seriesDate));
  let participantMembers = $derived(members.filter(member => event.participants.includes(member.id)));
  let accentClass = $derived(eventAccentBorder(event.participants, memberColors));
</script>

<article class={`${cardClasses('default', 'default')} min-w-0 ${accentClass}`}>
  <div class="flex flex-wrap items-start justify-between gap-2">
    <div class="min-w-0 flex-1">
      <svelte:element this={titleAs} class="break-words text-lg font-bold tracking-tight text-stone-950">{event.title}</svelte:element>
      <p class="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-stone-600">
        <Icon name="clock" class="h-3.5 w-3.5 shrink-0 text-stone-400" />
        <time datetime={event.date}>{viewHeading(event.date, 'day')}</time>
        <span aria-hidden="true" class="text-stone-400">·</span>
        <span class="font-medium text-stone-800">{eventTimeLabel(event)}</span>
      </p>
    </div>

    {#if isMultiDay || repeatText || (role === 'parent' && event.shared)}
      <div class="flex flex-wrap items-center gap-1.5">
        {#if isMultiDay && event.spanEndDate}
          <Badge tone="neutral">
            <Icon name="calendar" class="h-3 w-3 shrink-0" />
            Multi-day · {formatShortDate(event.seriesDate)} – {formatShortDate(event.spanEndDate)}
          </Badge>
        {:else if repeatText}
          <Badge tone="primary">
            <Icon name="repeat" class="h-3 w-3 shrink-0" />
            {repeatText}
          </Badge>
        {/if}
        {#if role === 'parent' && event.shared}
          <Badge tone="parent">
            <Icon name="tv" class="h-3 w-3 shrink-0" />
            On display
          </Badge>
        {/if}
      </div>
    {/if}
  </div>

  {#if event.location}
    <p class="mt-2.5 flex items-center gap-1.5 text-sm font-medium text-stone-700">
      <Icon name="pin" class="h-3.5 w-3.5 shrink-0 text-stone-400" />
      <span class="break-words">{event.location}</span>
    </p>
  {/if}

  {#if event.description}
    <p class="mt-2 break-words text-sm leading-relaxed text-stone-700">{event.description}</p>
  {/if}

  {#if participantMembers.length}
    <div class="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Participants">
      <span class="sr-only">With:</span>
      {#each participantMembers as member (member.id)}
        {@const color = memberColors.get(member.id)}
        <span class={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${color?.badge ?? 'border border-stone-200 bg-stone-100 text-stone-800'}`}>
          <span aria-hidden="true" class={`h-2 w-2 rounded-full ${color?.dot ?? 'bg-stone-500'}`}></span>
          {member.name}
        </span>
      {/each}
    </div>
  {/if}

  {#if event.checklists.length || role === 'parent'}
    <section aria-label="Preparation" class="mt-4 rounded-xl border border-teal-200/75 bg-teal-50/60 p-3.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="flex items-center gap-1.5 text-sm font-bold text-teal-950">
          <Icon name="list-checks" class="h-4 w-4 shrink-0 text-teal-700" />
          Preparation
        </p>
        {#if readiness.total}
          <Badge tone={readiness.ready ? 'success' : 'primary'}>
            {readiness.ready ? 'Ready' : `${readiness.completed}/${readiness.total}`}
          </Badge>
        {/if}
      </div>

      {#if readiness.total}
        <div class="mt-2 space-y-1.5">
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-teal-200/70" aria-hidden="true">
            <div class="h-full rounded-full bg-teal-700 transition-all" style={`width: ${readinessPercent}%`}></div>
          </div>
          <p class="text-sm font-semibold text-stone-900">Ready: {readiness.completed} of {readiness.total} items</p>
          <p class="text-xs text-stone-600">{readiness.ready ? 'Everything is ready!' : `${readiness.outstanding} ${readiness.outstanding === 1 ? 'thing' : 'things'} still to do`}</p>
        </div>
      {/if}

      {#if event.checklists.length}
        <ul class="mt-2 divide-y divide-teal-200/70">
          {#each event.checklists as list (list.id)}
            <li class="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 py-1.5">
              <a class="inline-flex min-h-11 items-center break-words text-sm font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-700" href={resolve('/lists/[id]', { id: list.id })}>{list.name}</a>
              <p class="text-xs font-medium text-stone-600">{list.completed} of {list.total} items ready</p>
            </li>
          {/each}
        </ul>
      {/if}

      {#if role === 'parent'}
        <div class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-teal-200/60 pt-1.5">
          <a class="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-700" href={resolve(`/lists/preparation/[eventId]/[occurrence]?${preparationContext}#add`, preparationParams)}>
            <Icon name="plus" class="h-3.5 w-3.5 shrink-0" />
            Add preparation checklist
          </a>
          <a class="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-700" href={resolve(`/lists/preparation/[eventId]/[occurrence]?${preparationContext}#attach`, preparationParams)}>
            <Icon name="link" class="h-3.5 w-3.5 shrink-0" />
            Attach existing checklist
          </a>
        </div>
      {/if}
    </section>
  {/if}

  {#if role === 'parent'}
    <div class="mt-4 space-y-3 border-t border-stone-200/80 pt-3.5">
      <Disclosure class="rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5" expanded={error?.id === event.id}>
        <summary class="text-sm font-semibold text-stone-800">Edit event</summary>
        {#if isRepeating}
          <p class="mt-2 text-xs text-stone-600">Changes apply to the whole series.</p>
        {/if}
        <EventForm initial={error?.id === event.id ? { ...error.input, id: event.id } : { ...event, date: event.seriesDate }} {members} button="Save changes" action={action('saveEvent')} />
      </Disclosure>

      <div class="flex flex-wrap items-center gap-2">
        {#if isRepeating}
          <form method="POST" action={action('cancel')}>
            <input type="hidden" name="id" value={event.id} />
            <input type="hidden" name="occurrence" value={event.date} />
            <button class={buttonClasses('ghost', 'sm')}>Cancel this occurrence</button>
          </form>
        {/if}
        <form method="POST" action={action('cancel')}>
          <input type="hidden" name="id" value={event.id} />
          <button class={buttonClasses('danger', 'sm')}>Cancel {isRepeating ? 'series' : 'event'}</button>
        </form>
      </div>
    </div>
  {/if}
</article>
