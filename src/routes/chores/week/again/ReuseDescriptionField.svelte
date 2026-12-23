<script lang="ts">
  import { inputClasses } from '../../../../lib/ui/styles';

  let { initial }: { initial: string } = $props();
  let value = $derived(initial);
</script>

<textarea
  name="description"
  aria-label="Description (optional)"
  maxlength="1000"
  rows="3"
  bind:value={value}
  class={`${inputClasses()} mt-1 min-h-20 resize-y`}
></textarea>
