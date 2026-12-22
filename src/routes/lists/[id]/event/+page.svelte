<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { viewHeading } from '../../../../lib/calendar/navigation';
  import { eventTimeLabel } from '../../../../lib/calendar/presentation';
  import Card from '../../../../lib/ui/Card.svelte';
  import Icon from '../../../../lib/ui/Icon.svelte';
  import Notice from '../../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../../lib/ui/PageHeader.svelte';
  import { buttonClasses } from '../../../../lib/ui/styles';
  import type { PageData } from './$types';

  type Form = { message: string; draft?: { selected: string; token: string }; removeToken?: string };
  let { data, form }: { data: PageData; form: Form | null } = $props();
  let choices = $derived(data.events.map(event => ({ ...event, value: `${event.id}/${event.date}` })));
  let eventField = $state<HTMLSelectElement>();
  let hydrated = $state(false);
  onMount(() => {
    hydrated = true;
    if (form?.draft && document.activeElement === document.body) eventField?.focus();
  });
</script>

<svelte:head><title>Link to calendar event · Family lists</title></svelte:head>

<main data-hydrated={hydrated} class="mx-auto max-w-3xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  <a class={buttonClasses('ghost', 'sm')} href={resolve('/lists/[id]', { id: data.list.id })}>
    <Icon name="arrow-left" class="h-3.5 w-3.5" />
    <span>← Back to checklist</span>
  </a>

  <div class="mt-3">
    <PageHeader title="Link to calendar event" description={data.list.name} />
  </div>

  {#if form?.message}
    <Notice tone="alert" class="mt-4">{form.message}</Notice>
    <div class="mt-2">
      <a
        class={buttonClasses('soft', 'sm')}
        href={resolve(`/lists/[id]/event?date=${data.date}`, { id: data.list.id })}
        data-sveltekit-reload
      >Reload link</a>
    </div>
  {/if}

  {#if data.link}
    <Card ariaLabel="Current calendar link" tone="subtle" class="mt-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p class="text-xs font-semibold uppercase tracking-wide text-teal-800">Current link</p>
          <p class="mt-1 break-words text-base font-bold text-stone-950">
            {data.link.title} · {viewHeading(data.link.date, 'day')}
          </p>
          {#if data.link.stale}
            <p class="mt-1 text-sm text-amber-950">
              This date was cancelled or moved. Choose another event or remove this link.
            </p>
          {/if}
        </div>
        <form method="POST" action={`?/remove&date=${data.date}`} aria-label="Remove calendar link">
          <input type="hidden" name="token" value={form?.removeToken ?? data.link.token} />
          <button class={buttonClasses('danger', 'sm')}>Remove calendar link</button>
        </form>
      </div>
    </Card>
  {/if}

  {#if !data.list.archived}
    <Card class="mt-5">
      <h2 class="text-lg font-bold text-stone-950">Choose an event date</h2>
      <p class="mt-1 text-sm text-stone-600">See events for two weeks starting on the date you choose.</p>

      <form method="GET" aria-label="Find calendar events" class="mt-4 flex flex-wrap items-end gap-3">
        <label>
          Starting date
          <input
            name="date"
            required
            type="date"
            defaultValue={data.date}
            class="mt-1 block rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
          />
        </label>
        <button class={buttonClasses('secondary', 'md')}>Show events</button>
      </form>

      {#if !choices.length}
        <p class="mt-4 rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-4 text-sm text-stone-600">
          There are no events in this range. Try another date.
        </p>
      {/if}

      {#if choices.length || form?.draft?.selected}
        <form method="POST" action={`?/link&date=${data.date}`} aria-label="Choose a calendar event" class="mt-5 grid gap-3.5 border-t border-stone-200/80 pt-4">
          <input type="hidden" name="token" value={form?.draft?.token ?? data.link?.token ?? ''} />
          <label>
            Calendar event
            <select bind:this={eventField} name="occurrence" required class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5">
              <option value="" selected={!form?.draft?.selected}>Choose an event</option>
              {#if form?.draft?.selected && !choices.some(event => event.value === form?.draft?.selected)}
                <option value={form.draft.selected} selected>Previously selected event</option>
              {/if}
              {#each choices as event (event.value)}
                <option value={event.value} selected={event.value === form?.draft?.selected}>
                  {event.title} · {viewHeading(event.date, 'day')} · {eventTimeLabel(event)}
                </option>
              {/each}
            </select>
          </label>
          <div>
            <button disabled={!choices.length} class={buttonClasses('primary', 'md')}>Save calendar link</button>
          </div>
        </form>
      {/if}
    </Card>
  {/if}
</main>
