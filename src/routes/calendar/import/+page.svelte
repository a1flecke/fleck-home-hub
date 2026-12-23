<script lang="ts">
  import { resolve } from '$app/paths';
  import ImportEventRow from './ImportEventRow.svelte';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, cardClasses, inputClasses, segmentedTabClasses } from '../../../lib/ui/styles';
  import { MAX_ICS_EVENTS, type ImportReview } from '../../../lib/calendar/ics';
  import type { PageData } from './$types';

  type ImportFormResult = {
    message?: string;
    ics?: string;
    sourceName?: string;
    importKey?: string;
    review?: ImportReview;
  };

  let { data, form }: { data: PageData; form: ImportFormResult | null } = $props();
  let ics = $derived(form?.ics ?? '');
  const action = (name: string) => `?/${name}&date=${encodeURIComponent(data.date)}&view=${data.view}`;
</script>

<svelte:head><title>Import calendar · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Import calendar (.ics)"
    description={`Upload a calendar file or paste iCalendar text from a school, sports team, or email invite. Times are converted to ${data.timezone}.`}
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Calendar sections">
        <a href={resolve(`/calendar?date=${encodeURIComponent(data.date)}&view=${data.view}`)} class={segmentedTabClasses(false)}>Family calendar</a>
        <a href={resolve(`/calendar/import?date=${encodeURIComponent(data.date)}&view=${data.view}`)} aria-current="page" class={segmentedTabClasses(true)}>Import calendar (.ics)</a>
        <a href={resolve('/calendar/feeds')} class={segmentedTabClasses(false)}>Feeds &amp; sync</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  <div class="mt-4 flex items-start gap-2.5 rounded-xl border border-stone-200/80 bg-stone-50/75 px-4 py-3 text-sm text-stone-600">
    <Icon name="info" class="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
    <p>Up to {MAX_ICS_EVENTS} events and 256 KB per import. Nothing is added until you review and confirm. Imported events are private by default and stay off the family display until you choose to share them.</p>
  </div>

  {#if !form?.review}
    <form method="POST" action={action('review')} enctype="multipart/form-data" aria-label="Upload or paste an iCalendar file" class={`${cardClasses('default', 'default')} mt-6 space-y-5`}>
      {#if form?.message}
        <Notice tone="alert">{form.message}</Notice>
      {/if}

      <label class="block">
        <span class="block text-sm font-semibold text-stone-900">Choose a .ics file</span>
        <input
          type="file"
          name="file"
          accept=".ics,text/calendar"
          class="mt-2 block w-full cursor-pointer rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-3 text-sm text-stone-700 transition-colors hover:border-teal-600/60 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-teal-50 file:px-3.5 file:py-2 file:text-sm file:font-semibold file:text-teal-900 hover:file:bg-teal-100"
        />
      </label>

      <label class="block">
        <span class="block text-sm font-semibold text-stone-900">Or paste iCalendar text</span>
        <span class="mt-1 block text-xs text-stone-600">Starts with BEGIN:VCALENDAR and contains VEVENT entries.</span>
        <textarea name="ics" rows="8" bind:value={ics} class={`${inputClasses()} mt-2 min-h-40 resize-y font-mono text-xs sm:text-sm`}></textarea>
      </label>

      <div class="flex flex-wrap items-center gap-3 border-t border-stone-200/80 pt-4">
        <button class={buttonClasses('primary', 'md')}>Review events</button>
        <a href={resolve(`/calendar?date=${encodeURIComponent(data.date)}&view=${data.view}`)} class={buttonClasses('ghost', 'md')}>Cancel</a>
      </div>
    </form>
  {:else}
    <section aria-label="Review imported calendar events" class={`${cardClasses('default', 'default')} mt-6`}>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 class="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">
            Review {form.review.items.length} {form.review.items.length === 1 ? 'event' : 'events'}{form.sourceName ? ` from ${form.sourceName}` : ''}
          </h2>
          <p class="mt-1 text-sm text-stone-600">Times are shown in {form.review.timezone}. Existing household events are never overwritten.</p>
        </div>
        <Badge tone="primary">{form.review.toImport} to import · {form.review.toSkip} skipped</Badge>
      </div>

      {#if form.message}
        <Notice tone="alert" class="mt-4">{form.message}</Notice>
      {/if}

      <form method="POST" action={action('confirm')} aria-label="Confirm calendar import" class="mt-5 space-y-5">
        <input type="hidden" name="rowCount" value={form.review.items.length} />
        <input type="hidden" name="importKey" value={form.importKey ?? ''} />

        {#each form.review.items as item, index (item.key)}
          <ImportEventRow {item} {index} members={data.members} />
        {/each}

        <div class="flex flex-wrap items-center gap-3 border-t border-stone-200/80 pt-4">
          <button class={buttonClasses('primary', 'md')}>Import selected events</button>
          <a href={resolve(`/calendar/import?date=${encodeURIComponent(data.date)}&view=${data.view}`)} class={buttonClasses('secondary', 'md')}>Choose a different file</a>
          <a href={resolve(`/calendar?date=${encodeURIComponent(data.date)}&view=${data.view}`)} class={buttonClasses('ghost', 'md')}>Cancel without saving</a>
        </div>
      </form>
    </section>
  {/if}
</main>
