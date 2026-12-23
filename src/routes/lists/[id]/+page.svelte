<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { checklistFilters, matchesChecklistFilter, removedChecklistItemDraft } from '../../../lib/checklists/readiness';
  import { viewHeading } from '../../../lib/calendar/navigation';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import FilterChips from '../../../lib/ui/FilterChips.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import { buttonClasses, chipClasses } from '../../../lib/ui/styles';
  import Disclosure from '../../calendar/Disclosure.svelte';
  import ItemRow from './ItemRow.svelte';
  import type { PageData } from './$types';

  type FormResult = {
    message: string;
    addText?: string;
    addRequestId?: string;
    editList?: { name: string; description: string; targetDate: string; shared: boolean; archived: boolean; version: number };
    editItem?: { id: string; name: string; version: number; assignedTo?: string | null };
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let readyCount = $derived(data.list.items.filter(item => item.completed).length);
  let progressPct = $derived(data.list.items.length > 0 ? Math.round((readyCount / data.list.items.length) * 100) : 0);
  let removedDraft = $derived(removedChecklistItemDraft(data.list.items, form?.editItem));
  let visibleItems = $derived(
    data.list.items.filter(item => item.id === form?.editItem?.id || matchesChecklistFilter(data.filter, item))
  );
  let ready = $derived(visibleItems.filter(item => item.completed));
  let todo = $derived(visibleItems.filter(item => !item.completed));
  const listAction = (name: string) => (data.filter === 'all' ? `?/${name}` : `?/${name}&items=${data.filter}`);
  let description = $derived(form?.editList?.description ?? data.list.description ?? '');
  let addText = $derived(form?.addText ?? '');
  let main: HTMLElement;
  let hydrated = $state(false);

  onMount(() => {
    hydrated = true;
    if (document.activeElement === document.body) {
      main.querySelector<HTMLElement>('[data-recovery-focus]')?.focus();
    }
  });
</script>

<svelte:head><title>{data.list.name} · Family lists</title></svelte:head>

<main bind:this={main} data-hydrated={hydrated} class="mx-auto max-w-3xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <a class={buttonClasses('ghost', 'sm')} href={resolve('/lists')}>
      <Icon name="arrow-left" class="h-3.5 w-3.5" />
      <span>← Family lists</span>
    </a>

    {#if data.role === 'parent'}
      <div class="flex flex-wrap items-center gap-2">
        <a
          class={buttonClasses('ghost', 'sm')}
          href={resolve('/lists/copy/[source]/[id]', { source: 'list', id: data.list.id })}
        >
          <Icon name="repeat" class="h-3.5 w-3.5" />
          <span>Use this list again</span>
        </a>
        <form method="POST" action={listAction('saveTemplate')}>
          <button class={buttonClasses('soft', 'sm')}>Save as template</button>
        </form>
      </div>
    {/if}
  </div>

  <!-- Checklist Readiness Header -->
  <header class="mt-3 rounded-2xl border border-teal-200/80 bg-teal-50/85 p-5 shadow-2xs sm:p-6">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0 flex-1">
        <h1 class="break-words text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">{data.list.name}</h1>
        {#if data.list.description}
          <p class="mt-2 whitespace-pre-wrap break-words text-sm text-stone-700">{data.list.description}</p>
        {/if}
        <p class="mt-2 text-xs font-medium text-stone-600">
          {data.list.shared ? 'Shared with family' : 'Parents only'}{data.list.targetDate ? ' · ' + data.list.targetDate : ''}{data.list.archived ? ' · Archived' : ''}
        </p>
      </div>
      {#if data.list.items.length > 0 && readyCount === data.list.items.length}
        <Badge tone="success">All ready</Badge>
      {/if}
    </div>

    <div class="mt-4">
      <div class="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p class="font-bold text-teal-950">{readyCount} of {data.list.items.length} items ready</p>
        <p class="text-xs font-medium text-stone-600">{data.list.items.length - readyCount} still to do</p>
      </div>
      {#if data.list.items.length}
        <div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-inset ring-teal-200/80" aria-hidden="true">
          <div class="h-full rounded-full bg-teal-700 transition-all" style={`width: ${progressPct}%`}></div>
        </div>
        <progress aria-label="Checklist progress" value={readyCount} max={data.list.items.length} class="sr-only"></progress>
      {/if}
    </div>
  </header>

  {#if form?.message}
    <Notice tone="alert" class="mt-4">{form.message}</Notice>
  {/if}

  {#if removedDraft}
    {@const removedSelected = removedDraft.assignedTo ?? null}
    {@const removedUnavailable = removedSelected !== null && !data.assignees.some(person => person.id === removedSelected)}
    <Card ariaLabel="Removed item draft" tone="warm" class="mt-4">
      <h2 class="text-lg font-bold text-stone-950">Removed item draft</h2>
      <p class="mt-1 text-sm text-stone-700">
        This item was removed in another session. Your unsaved draft is kept below, but saving will be rejected.
      </p>
      <form method="POST" action={listAction('editItem')} aria-label="Edit removed item" class="mt-3 grid gap-3">
        <input type="hidden" name="id" value={removedDraft.id} />
        <input type="hidden" name="version" value={removedDraft.version} />
        <label>
          Item name
          <input
            name="name"
            required
            maxlength="120"
            defaultValue={removedDraft.name}
            data-recovery-focus=""
            class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
          />
        </label>
        <label>
          Assigned to
          <select name="assignedTo" class="mt-1 block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5">
            <option value="" selected={removedSelected === null}>Unassigned</option>
            {#if removedUnavailable}
              <option value={removedSelected} selected>Unavailable member</option>
            {/if}
            {#each data.assignees as person (person.id)}
              <option value={person.id} selected={person.id === removedSelected}>{person.name}</option>
            {/each}
          </select>
        </label>
        <div>
          <button class={buttonClasses('primary', 'md')}>Save item</button>
        </div>
      </form>
    </Card>
  {/if}

  {#if data.role === 'parent'}
    <!-- Calendar Event Link Strip -->
    <Card ariaLabel="Calendar event" padding="compact" class="mt-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-start gap-2.5">
          <span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/80">
            <Icon name="calendar" class="h-4 w-4" />
          </span>
          <div>
            <p class="text-sm font-bold text-stone-950">Calendar event</p>
            {#if data.eventLink}
              <p class="mt-0.5 break-words text-sm text-stone-700">
                {data.eventLink.title} · {viewHeading(data.eventLink.date, 'day')}
              </p>
              {#if data.eventLink.stale}
                <p class="mt-1 text-xs font-medium text-amber-900">
                  This date was cancelled or moved. Your checklist is still here.
                </p>
              {/if}
            {:else}
              <p class="mt-0.5 text-xs text-stone-500">Not linked to a calendar event yet.</p>
            {/if}
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 text-sm">
          {#if data.eventLink && !data.eventLink.stale}
            <a
              class={buttonClasses('soft', 'sm')}
              href={resolve(`/calendar?date=${data.eventLink.date}&view=day`)}
            >Open in calendar</a>
          {/if}
          {#if !data.list.archived || data.eventLink}
            <a
              class={buttonClasses('ghost', 'sm')}
              href={resolve('/lists/[id]/event', { id: data.list.id })}
            >{data.eventLink ? 'Change or remove calendar link' : 'Link to calendar event'}</a>
          {/if}
        </div>
      </div>
    </Card>

    {#if !data.list.archived}
      <Card padding="compact" class="mt-4">
        <h2 class="text-base font-bold text-stone-950">Add things to do</h2>
        <form method="POST" action={listAction('add')} aria-label="Add things to do" class="mt-3 grid gap-3">
          <input type="hidden" name="requestId" value={form?.addRequestId || data.addRequestId} />
          <label>
            Things to add
            <textarea
              name="text"
              required
              maxlength="12000"
              rows="2"
              bind:value={addText}
              placeholder="Add one item or paste several, one per line"
              data-recovery-focus={form?.addText !== undefined ? '' : undefined}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            ></textarea>
          </label>
          <div>
            <button class={buttonClasses('primary', 'sm')}>
              <Icon name="plus" class="h-4 w-4" />
              <span>Add items</span>
            </button>
          </div>
        </form>
      </Card>
    {/if}

    <Disclosure
      class="mt-4 rounded-2xl border border-stone-200/90 bg-white px-4 py-3 shadow-2xs"
      expanded={!!form?.editList}
    >
      <summary class="min-h-10 py-1 text-sm font-bold text-stone-900">List details</summary>
      <form method="POST" action={listAction('update')} aria-label="Edit list details" class="mt-3 grid gap-3 border-t border-stone-200/80 pt-3">
        <input type="hidden" name="version" value={form?.editList?.version ?? data.list.version} />
        <div class="grid gap-3 sm:grid-cols-2">
          <label>
            List name
            <input
              name="name"
              required
              maxlength="120"
              defaultValue={form?.editList?.name ?? data.list.name}
              data-recovery-focus={form?.editList ? '' : undefined}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            />
          </label>
          <label>
            Target date (optional)
            <input
              name="targetDate"
              type="date"
              defaultValue={form?.editList?.targetDate ?? data.list.targetDate ?? ''}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            />
          </label>
        </div>
        <label>
          Description (optional)
          <textarea
            name="description"
            maxlength="1000"
            rows="2"
            bind:value={description}
            class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
          ></textarea>
        </label>
        <div class="flex flex-wrap gap-x-5 gap-y-2">
          <label class="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-stone-800">
            <input
              type="checkbox"
              name="shared"
              value="yes"
              defaultChecked={form?.editList?.shared ?? data.list.shared}
              class="h-4 w-4 rounded"
            />
            <span>Share with family</span>
          </label>
          <label class="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-stone-800">
            <input
              type="checkbox"
              name="archived"
              value="yes"
              defaultChecked={form?.editList?.archived ?? data.list.archived}
              class="h-4 w-4 rounded"
            />
            <span>Archive this list</span>
          </label>
        </div>
        <div>
          <button class={buttonClasses('secondary', 'sm')}>Save list details</button>
        </div>
      </form>
    </Disclosure>
  {/if}

  <FilterChips ariaLabel="Filter items" class="mt-5">
    {#each checklistFilters as [filter, label] (filter)}
      <a
        href={resolve(filter === 'all' ? '/lists/[id]' : `/lists/[id]?items=${filter}`, { id: data.list.id })}
        aria-current={data.filter === filter ? 'page' : undefined}
        class={chipClasses(data.filter === filter)}
      >{label}</a>
    {/each}
  </FilterChips>

  {#if data.filter !== 'completed' || todo.length > 0}
    <Card ariaLabelledby="still-to-do" padding="compact" class="mt-4">
      <div class="flex items-center gap-2">
        <h2 id="still-to-do" class="text-lg font-bold text-stone-950">Still to do</h2>
        <Badge tone="neutral">{todo.length}</Badge>
      </div>
      {#if todo.length === 0}
        <p class="mt-3 rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-4 text-sm text-stone-600">
          {data.list.items.length === 0
            ? 'No items yet.'
            : readyCount === data.list.items.length
              ? 'Everything is ready!'
              : 'No outstanding items match this filter.'}
        </p>
      {:else}
        <div class="mt-2">
          {#each todo as item (item.id)}
            <ItemRow
              {item}
              editable={data.role === 'parent'}
              archived={data.list.archived}
              assignees={data.assignees}
              action={listAction}
              draft={form?.editItem?.id === item.id ? form.editItem : undefined}
            />
          {/each}
        </div>
      {/if}
    </Card>
  {/if}

  {#if data.filter !== 'todo' || ready.length > 0}
    <Disclosure
      class="mt-4 rounded-2xl border border-stone-200/90 bg-white px-4 py-3 shadow-2xs"
      expanded={data.filter === 'completed' || ready.some(item => item.id === form?.editItem?.id)}
    >
      <summary class="min-h-10 py-1 text-lg font-bold text-stone-900">Done ({ready.length})</summary>
      <div class="mt-2 border-t border-stone-200/80 pt-1">
        {#each ready as item (item.id)}
          <ItemRow
            {item}
            editable={data.role === 'parent'}
            archived={data.list.archived}
            assignees={data.assignees}
            action={listAction}
            draft={form?.editItem?.id === item.id ? form.editItem : undefined}
          />
        {:else}
          <p class="py-3 text-sm text-stone-500">Ready items will appear here.</p>
        {/each}
      </div>
    </Disclosure>
  {/if}
</main>
