<script lang="ts">
  let { id, name, initial }: { id: string; name: string; initial: boolean } = $props();
  let checked = $derived(initial);
</script>

<label
  class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-stone-300/90 bg-white px-4 py-2 text-sm font-medium text-stone-700 shadow-2xs transition-colors hover:border-stone-400 hover:bg-stone-50 has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50 has-[:checked]:font-semibold has-[:checked]:text-teal-950"
>
  <input name="assignee" type="checkbox" value={id} bind:checked={checked} class="h-4 w-4 shrink-0" />
  <span>{name}</span>
</label>
