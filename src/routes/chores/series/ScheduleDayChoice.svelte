<script lang="ts">
  let { index, label, initial }: { index: number; label: string; initial: boolean } = $props();
  let checked = $derived(initial);
</script>

<label
  class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-stone-300/90 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 shadow-2xs transition-colors hover:border-stone-400 hover:bg-stone-50 has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50 has-[:checked]:font-semibold has-[:checked]:text-teal-950"
>
  <input name="weekday" type="checkbox" value={index} bind:checked={checked} class="h-4 w-4 shrink-0" />
  <span>{label}</span>
</label>
