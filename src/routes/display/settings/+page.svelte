<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatMediumDate } from '../../../lib/dates/format';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import { buttonClasses } from '../../../lib/ui/styles';

  let { data, form } = $props();
  let selected = $derived(`household=${encodeURIComponent(data.householdId)}`);
  // A named action replaces the whole query string, so carry the household and the shared-list page.
  let shareAction = $derived(`?/share&${selected}&sharedPage=${data.choices.shared.page}`);
</script>

{#snippet choiceRow(
  kind: 'event' | 'chore',
  item: { id: string; title: string; shared: number; date: string; cancelled?: number },
  detailPrefix: string
)}
  <article class="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
    <div class="min-w-0">
      <div class="flex flex-wrap items-center gap-2">
        <h3 class="text-base font-semibold text-stone-950">{item.title}</h3>
        {#if item.shared}
          <Badge tone="success">On display</Badge>
        {/if}
        {#if item.cancelled}
          <Badge tone="danger">Cancelled</Badge>
        {/if}
      </div>
      <p class="mt-1 text-sm text-stone-600">
        {detailPrefix}<time datetime={item.date} class="tabular-nums">{item.date}</time>
      </p>
    </div>

    <form method="POST" action={shareAction} class="shrink-0">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="visible" value={item.shared ? 'no' : 'yes'} />
      {#if item.shared}
        <button
          class="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          Remove from display
        </button>
      {:else}
        <button class={buttonClasses('soft', 'sm')}>
          <Icon name="plus" class="h-3.5 w-3.5" />
          Show on display
        </button>
      {/if}
    </form>
  </article>
{/snippet}

<svelte:head>
  <title>Display settings · Fleck Home Hub</title>
</svelte:head>

<main class="hub-page max-w-4xl space-y-6">
  <PageHeader
    eyebrow="Family display"
    title="Choose what to share"
    description="Only selected titles, dates, times, and chore status appear on the display. Shared event choices apply to the whole series."
  >
    {#snippet actions()}
      <a href={resolve(`/display?${selected}`)} class={buttonClasses('primary', 'sm')}>
        <Icon name="tv" class="h-4 w-4" />
        View family display
      </a>
      <a href={resolve(`/settings/displays?${selected}`)} class={buttonClasses('secondary', 'sm')}>
        <Icon name="settings" class="h-4 w-4" />
        Household displays
      </a>
    {/snippet}
  </PageHeader>

  <p class="text-sm text-stone-600">
    Showing events and chores available from
    <time datetime={data.today} class="font-medium text-stone-800">{formatMediumDate(data.today)}</time>
    through
    <time datetime={data.end} class="font-medium text-stone-800">{formatMediumDate(data.end)}</time>;
    a chore appears on its due date.
  </p>

  {#if data.households.length > 1}
    <Card tone="sunken" padding="compact">
      <form method="GET" class="flex flex-wrap items-end gap-3">
        <label class="grid min-w-52 flex-1 gap-1.5 text-sm font-semibold text-stone-800">
          Household
          <select
            name="household"
            class="min-h-11 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900"
          >
            {#each data.households as household (household.id)}
              <option value={household.id} selected={household.id === data.householdId}>
                {household.name}
              </option>
            {/each}
          </select>
        </label>
        <button class={buttonClasses('secondary', 'md')}>Show household</button>
      </form>
    </Card>
  {/if}

  {#if form?.message}
    <Notice tone={form.message === 'Display updated.' ? 'status' : 'alert'}>
      {form.message}
    </Notice>
  {/if}

  <section aria-label="Choose what to share" class="space-y-5">
    <Card padding="default">
      <div class="flex items-center justify-between gap-3 border-b border-stone-200/80 pb-3.5">
        <div class="flex items-center gap-2.5">
          <Icon name="calendar" class="h-5 w-5 text-teal-800" />
          <h2 class="text-lg font-bold text-stone-950">Events</h2>
        </div>
        {#if data.choices.window.events.length}
          <Badge tone="neutral">{data.choices.window.events.length}</Badge>
        {/if}
      </div>
      <div class="mt-4 divide-y divide-stone-200/80">
        {#each data.choices.window.events as item (item.id)}
          {@render choiceRow('event', item, item.repeats ? 'Repeating series from ' : '')}
        {:else}
          <p class="py-2 text-sm text-stone-500">No events in this window.</p>
        {/each}
      </div>
    </Card>

    <Card padding="default">
      <div class="flex items-center justify-between gap-3 border-b border-stone-200/80 pb-3.5">
        <div class="flex items-center gap-2.5">
          <Icon name="check-circle" class="h-5 w-5 text-teal-800" />
          <h2 class="text-lg font-bold text-stone-950">Chores</h2>
        </div>
        {#if data.choices.window.chores.length}
          <Badge tone="neutral">{data.choices.window.chores.length}</Badge>
        {/if}
      </div>
      <div class="mt-4 divide-y divide-stone-200/80">
        {#each data.choices.window.chores as item (item.id)}
          {@render choiceRow('chore', item, 'Due ')}
        {:else}
          <p class="py-2 text-sm text-stone-500">No chores due in this window.</p>
        {/each}
      </div>
    </Card>
  </section>

  <section aria-label="Shared outside this window">
    <Card padding="default">
      <div class="border-b border-stone-200/80 pb-3.5">
        <h2 class="text-lg font-bold text-stone-950">Shared outside this window</h2>
        <p class="mt-1 text-sm text-stone-600">
          Earlier, later, cancelled, or skipped records that are still selected. Newest first;
          remove any you no longer need.
        </p>
      </div>

      {#if data.choices.shared.total}
        <p class="mt-3 text-xs font-medium text-stone-500">
          Showing {data.choices.shared.items.length} of {data.choices.shared.total}.
        </p>
        <div class="mt-3 divide-y divide-stone-200/80">
          {#each data.choices.shared.items as item (`${item.kind}:${item.id}`)}
            {@render choiceRow(
              item.kind,
              { ...item, shared: 1 },
              item.kind === 'event'
                ? item.repeats
                  ? 'Repeating series from '
                  : ''
                : 'Chore due '
            )}
          {/each}
        </div>

        {#if data.choices.shared.pageCount > 1}
          <nav
            aria-label="Shared selection pages"
            class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 pt-4 text-sm"
          >
            <div>
              {#if data.choices.shared.page > 1}
                <a
                  href={resolve(`/display/settings?${selected}&sharedPage=${data.choices.shared.page - 1}`)}
                  class="font-semibold text-teal-800 hover:text-teal-950 hover:underline"
                >
                  Previous page
                </a>
              {/if}
            </div>
            <span class="font-medium text-stone-600 tabular-nums">
              Page {data.choices.shared.page} of {data.choices.shared.pageCount}
            </span>
            <div>
              {#if data.choices.shared.page < data.choices.shared.pageCount}
                <a
                  href={resolve(`/display/settings?${selected}&sharedPage=${data.choices.shared.page + 1}`)}
                  class="font-semibold text-teal-800 hover:text-teal-950 hover:underline"
                >
                  Next page
                </a>
              {/if}
            </div>
          </nav>
        {/if}
      {:else}
        <p class="mt-4 text-sm text-stone-500">Nothing else is shared.</p>
      {/if}
    </Card>
  </section>
</main>
