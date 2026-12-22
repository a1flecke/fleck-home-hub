<script lang="ts">
  import { GROCERY_CATEGORIES } from '../../lib/grocery/grouping';

  let { initial }: { initial: { name: string; quantity: string; unit: string; category?: string } } = $props();
  let name = $derived(initial.name);
  let quantity = $derived(initial.quantity);
  let unit = $derived(initial.unit);
  let category = $derived(initial.category ?? '');
</script>

<div class="grid grid-cols-[4.75rem_5.75rem_minmax(0,1fr)] gap-2 sm:grid-cols-12 sm:gap-2.5">
  <label class="col-span-3 text-xs font-semibold text-stone-700 sm:col-span-5">
    Item
    <input
      name="name"
      defaultValue={name}
      required
      maxlength="200"
      placeholder="Milk, berries, sourdough…"
      class="mt-1 block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-950 placeholder:text-stone-400"
    />
  </label>

  <label class="text-xs font-semibold text-stone-700 sm:col-span-2">
    Quantity
    <input
      name="quantity"
      defaultValue={quantity}
      maxlength="60"
      placeholder="Qty"
      class="mt-1 block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-950 placeholder:text-stone-400"
    />
  </label>

  <label class="text-xs font-semibold text-stone-700 sm:col-span-2">
    Unit
    <input
      name="unit"
      defaultValue={unit}
      maxlength="60"
      placeholder="Unit"
      class="mt-1 block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-950 placeholder:text-stone-400"
    />
  </label>

  <label class="text-xs font-semibold text-stone-700 sm:col-span-3">
    Aisle / category
    <select
      name="category"
      class="mt-1 block min-h-10 w-full rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-sm text-stone-950"
    >
      <option value="" selected={category === ''}>No category</option>
      {#each GROCERY_CATEGORIES as option (option)}
        <option value={option} selected={category === option}>{option}</option>
      {/each}
    </select>
  </label>
</div>
