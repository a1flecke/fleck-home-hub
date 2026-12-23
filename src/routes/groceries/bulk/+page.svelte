<script lang="ts">
  import { resolve } from '$app/paths';
  import { MAX_BULK_INPUT_CHARS, MAX_BULK_LINES, type BulkReview, type BulkReviewItem } from '../../../lib/grocery/bulk';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, segmentedTabClasses } from '../../../lib/ui/styles';

  type BulkForm = {
    message?: string;
    list?: string;
    review?: BulkReview;
  };

  let { form }: { form: BulkForm | null } = $props();
  let list = $derived(form?.list ?? '');

  function amount(item: BulkReviewItem): string {
    return [item.quantity, item.unit].filter(Boolean).join(' ');
  }

  function existingLabel(item: BulkReviewItem): string {
    if (!item.existing) return '';
    const value = [item.existing.quantity, item.existing.unit].filter(Boolean).join(' ');
    return value ? `${item.existing.name} (${value})` : item.existing.name;
  }
</script>

<svelte:head><title>Add several groceries · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-5 text-stone-900 sm:px-6 sm:py-7">
  <PageHeader
    title="Add several groceries"
    description={`Paste one item per line (up to ${MAX_BULK_LINES} lines). Review and edit every item before anything is added.`}
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Groceries navigation">
        <a href={resolve('/groceries')} class={segmentedTabClasses(false)}>Grocery list</a>
        <a href={resolve('/groceries/bulk')} aria-current="page" class={segmentedTabClasses(true)}>
          Paste several items at once
        </a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  {#if !form?.review}
    <Card as="div" class="mt-6">
      <form method="POST" action="?/review" aria-label="Paste a grocery list" class="grid gap-3.5">
        {#if form?.message}
          <Notice tone="alert">{form.message}</Notice>
        {/if}
        <div>
          <label for="bulk-list" class="text-sm font-bold text-stone-900">Paste your list</label>
          <p id="bulk-list-help" class="mt-0.5 text-xs text-stone-600">
            For example, “2 gallons milk”. Lines that cannot be split confidently stay whole for you to correct.
          </p>
        </div>
        <textarea
          id="bulk-list"
          name="list"
          rows="8"
          required
          maxlength={MAX_BULK_INPUT_CHARS}
          bind:value={list}
          aria-describedby="bulk-list-help"
          placeholder="2 gallons milk&#10;3 Honeycrisp apples&#10;1 loaf sourdough"
          class="block w-full rounded-xl border border-stone-300 bg-white p-3.5 text-base text-stone-950"
        ></textarea>
        <div class="flex flex-wrap items-center gap-3">
          <button class={buttonClasses('primary', 'md')}>Review list</button>
          <a href={resolve('/groceries')} class={buttonClasses('ghost', 'md')}>Back to grocery list</a>
        </div>
      </form>
    </Card>
  {:else}
    <Card ariaLabel="Review bulk groceries" class="mt-6">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-xl font-bold text-stone-950">
          Review {form.review.items.length} {form.review.items.length === 1 ? 'item' : 'items'}
        </h2>
        <Badge tone="primary">{form.review.toAdd} to add · {form.review.toSkip} skipped</Badge>
      </div>

      {#if form.message}
        <Notice tone="alert" class="mt-3">{form.message}</Notice>
      {/if}
      <p class="mt-2 text-xs text-stone-600">
        Check each name, quantity, and unit. Existing items are never changed or combined automatically.
      </p>

      <form method="POST" action="?/confirm" aria-label="Add reviewed groceries" class="mt-4 grid gap-3.5">
        <input type="hidden" name="rowCount" value={form.review.items.length} />

        {#each form.review.items as item, index (item.key)}
          <fieldset
            class="rounded-xl border border-stone-200/90 bg-stone-50/70 p-4"
            data-key={item.key}
          >
            <legend class="px-1.5 text-xs font-bold text-stone-700">Original line: {item.line}</legend>

            {#if item.needsReview}
              <p class="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                This line could not be split confidently. Check the name, quantity and unit before adding it.
              </p>
            {/if}
            {#if item.existing}
              <p class="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                Already on your list: {existingLabel(item)}. It is skipped by default and will not be changed or combined.
              </p>
            {/if}
            {#if item.duplicateOfBatch}
              <p class="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
                This name also appears earlier in the pasted list. It is skipped by default so quantities are not combined.
              </p>
            {/if}

            <input type="hidden" name={`key-${index}`} value={item.key} />
            <input type="hidden" name={`line-${index}`} value={item.line} />

            <div class="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-12">
              <label class="col-span-2 text-xs font-semibold text-stone-700 sm:col-span-6">
                Item name
                <input
                  name={`name-${index}`}
                  defaultValue={item.name}
                  required
                  maxlength="200"
                  class="mt-1 block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label class="text-xs font-semibold text-stone-700 sm:col-span-3">
                Quantity
                <input
                  name={`quantity-${index}`}
                  defaultValue={item.quantity}
                  maxlength="60"
                  class="mt-1 block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
              <label class="text-xs font-semibold text-stone-700 sm:col-span-3">
                Unit
                <input
                  name={`unit-${index}`}
                  defaultValue={item.unit}
                  maxlength="60"
                  class="mt-1 block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
                />
              </label>
            </div>

            {#if amount(item)}
              <p class="mt-2 text-xs text-stone-500">Parsed amount: {amount(item)}</p>
            {/if}

            <fieldset class="mt-3">
              <legend class="text-xs font-semibold text-stone-700">Decision</legend>
              <div class="mt-1.5 flex flex-wrap gap-2.5">
                <label class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:border-teal-300">
                  <input
                    type="radio"
                    name={`action-${index}`}
                    value="add"
                    defaultChecked={item.action === 'add'}
                    class="h-4 w-4"
                  />
                  <span>Add this item</span>
                </label>
                <label class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:border-stone-400">
                  <input
                    type="radio"
                    name={`action-${index}`}
                    value="skip"
                    defaultChecked={item.action === 'skip'}
                    class="h-4 w-4"
                  />
                  <span>Skip this item</span>
                </label>
              </div>
            </fieldset>

            {#if item.existing || item.duplicateOfBatch}
              <p class="mt-2 text-xs text-stone-500">
                Bulk entry does not create an intentional duplicate. To keep a separate duplicate, skip it here and use the individual Add item form on the grocery list.
              </p>
            {/if}
          </fieldset>
        {/each}

        <div class="mt-2 flex flex-wrap items-center gap-3">
          <button class={buttonClasses('primary', 'md')}>Add selected items</button>
          <a href={resolve('/groceries')} class={buttonClasses('ghost', 'md')}>Cancel without saving</a>
        </div>
      </form>
    </Card>
  {/if}
</main>
