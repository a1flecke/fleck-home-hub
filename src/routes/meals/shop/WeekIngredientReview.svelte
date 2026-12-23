<script lang="ts">
  import { resolve } from '$app/paths';
  import type { WeekIngredientReview, WeekIngredientReviewItem } from '../../../lib/grocery/week';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../../lib/ui/styles';

  let { review, weekStart, confirmationKey, message }: { review: WeekIngredientReview; weekStart: string; confirmationKey: string; message?: string } = $props();

  function sourceLabel(item: WeekIngredientReviewItem): string {
    if (item.source === 'family') return 'Family-entered ingredients';
    return item.group ? `Recipe ingredients from eMeals · ${item.group}` : 'Recipe ingredients from eMeals';
  }

  function amount(quantity: string, unit: string): string {
    return [quantity, unit].filter(Boolean).join(' ');
  }

  function existingLabel(item: WeekIngredientReviewItem): string {
    if (!item.existing) return '';
    const value = amount(item.existing.quantity, item.existing.unit);
    return value ? `${item.existing.name} (${value})` : item.existing.name;
  }
</script>

<section aria-label="Review week ingredients for groceries" class={`${cardClasses('default', 'default')} mt-6`}>
  <div class="flex flex-wrap items-baseline justify-between gap-2">
    <h2 class="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">
      Review {review.items.length} {review.items.length === 1 ? 'ingredient' : 'ingredients'}
    </h2>
    <Badge tone="primary">{review.items.length} selected</Badge>
  </div>
  <p class="mt-1.5 text-sm leading-relaxed text-stone-600">
    Check every name, quantity and unit. Existing items and other selected meals are never changed or combined automatically.
  </p>
  {#if message}
    <Notice tone="warning" class="mt-4">{message}</Notice>
  {/if}
  <form method="POST" action={`?/confirm&week=${encodeURIComponent(weekStart)}`} aria-label="Confirm week ingredients for groceries" class="mt-5 grid gap-4">
    <input type="hidden" name="week" value={weekStart} />
    <input type="hidden" name="confirmationKey" value={confirmationKey} />
    <input type="hidden" name="rowCount" value={review.items.length} />
    {#each review.items as item, index (item.key)}
      <fieldset class="rounded-2xl border border-stone-200/90 bg-stone-50/45 p-4 sm:p-5" data-key={item.key}>
        <legend class="px-1.5 text-base font-bold text-stone-950">{item.line}</legend>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-xs font-medium text-stone-600">{sourceLabel(item)}</p>
          <div class="flex flex-wrap items-center gap-1.5">
            {#if item.existing}<Badge tone="warning">Already on list</Badge>{/if}
            {#if item.duplicateOfSelection}<Badge tone="warning">Skipped by default</Badge>{/if}
            {#if item.needsReview}<Badge tone="warning">Needs check</Badge>{/if}
            {#if !item.existing && !item.duplicateOfSelection && !item.needsReview}<Badge tone="primary">Ready to add</Badge>{/if}
          </div>
        </div>
        <p class="mt-2 text-sm text-stone-700">
          <span class="font-semibold text-stone-900">Needed for:</span>
          {item.requiredBy.map(requirement => `${requirement.mealTitle} (${requirement.mealDate}${amount(requirement.quantity, requirement.unit) ? `, ${amount(requirement.quantity, requirement.unit)}` : ''})`).join(' · ')}
        </p>
        {#if item.needsReview}
          <p class="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-sm text-amber-950">
            This line could not be split confidently. Check the name, quantity and unit.
          </p>
        {/if}
        {#if item.duplicateOfSelection}
          <p class="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2.5 text-sm text-amber-950">
            This ingredient also appears for another selected meal. Quantities are not combined and this row is skipped by default. Choose Add this item to keep a separate row.
          </p>
        {/if}
        {#if item.existing}
          <p class="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3.5 py-2.5 text-sm font-medium text-amber-950">
            Already on your list: {existingLabel(item)}. Quantities are not combined.
          </p>
        {/if}
        <input type="hidden" name={`key-${index}`} value={item.key} />
        <input type="hidden" name={`line-${index}`} value={item.line} />
        <div class="mt-3.5 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <label class="block">
            Item name
            <input name={`name-${index}`} defaultValue={item.name} required maxlength="200" class={`mt-1.5 ${inputClasses()}`} />
          </label>
          <label class="block">
            Quantity
            <input name={`quantity-${index}`} defaultValue={item.quantity} maxlength="60" class={`mt-1.5 ${inputClasses()}`} />
          </label>
          <label class="block">
            Unit
            <input name={`unit-${index}`} defaultValue={item.unit} maxlength="60" class={`mt-1.5 ${inputClasses()}`} />
          </label>
        </div>
        <fieldset class="mt-4">
          <legend class="text-xs font-semibold tracking-wide text-stone-600 uppercase">Action</legend>
          <div class="mt-2 grid gap-2 sm:grid-cols-2">
            {#if item.existing}
              <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300">
                <input type="radio" name={`action-${index}`} value="skip" defaultChecked={item.action === 'skip'} class="h-5 w-5 shrink-0" />
                Skip this item
              </label>
              <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300">
                <input type="radio" name={`action-${index}`} value="duplicate" defaultChecked={item.action === 'duplicate'} class="h-5 w-5 shrink-0" />
                Keep separate duplicate
              </label>
            {:else}
              <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300">
                <input type="radio" name={`action-${index}`} value="add" defaultChecked={item.action === 'add'} class="h-5 w-5 shrink-0" />
                Add this item
              </label>
              <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300">
                <input type="radio" name={`action-${index}`} value="skip" defaultChecked={item.action === 'skip'} class="h-5 w-5 shrink-0" />
                Skip this item
              </label>
            {/if}
          </div>
        </fieldset>
      </fieldset>
    {/each}
    <div class="flex flex-wrap items-center gap-2.5 pt-1">
      <button class={buttonClasses('primary', 'md')}>Add reviewed ingredients</button>
      <a href={resolve(`/meals/shop?week=${weekStart}`)} class={buttonClasses('secondary', 'md')}>Choose different ingredients</a>
      <a href={resolve('/groceries')} class={buttonClasses('ghost', 'md')}>Cancel</a>
    </div>
  </form>
</section>
