<script lang="ts">
  import { GROCERY_CATEGORIES } from '../../lib/grocery/grouping';
  let { initial }: { initial: { name: string; quantity: string; unit: string; category?: string } } = $props();
  let name = $derived(initial.name), quantity = $derived(initial.quantity), unit = $derived(initial.unit), category = $derived(initial.category ?? '');
</script>
<div class="grid gap-3 sm:grid-cols-2">
  <label class="sm:col-span-2">Item<input name="name" defaultValue={name} required maxlength="200" class="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5" /></label>
  <label>Quantity<input name="quantity" defaultValue={quantity} maxlength="60" class="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5" /></label>
  <label>Unit<input name="unit" defaultValue={unit} maxlength="60" class="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5" /></label>
  <label class="sm:col-span-2">Aisle / category
    <select name="category" class="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5">
      <option value="" selected={category === ''}>No category</option>
      {#each GROCERY_CATEGORIES as option (option)}
        <option value={option} selected={category === option}>{option}</option>
      {/each}
    </select>
  </label>
</div>
