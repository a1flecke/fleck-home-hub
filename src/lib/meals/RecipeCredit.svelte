<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import { recipeAttribution } from './recipe-link';
  let { source, recipeUrl }: { source?: string | null; recipeUrl?: string | null } = $props();
  let attribution = $derived(recipeAttribution(source, recipeUrl));
</script>

{#if attribution && (attribution.credit || (attribution.verifiedSource && attribution.enteredSource) || (attribution.linkLabel && attribution.url))}
  <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-stone-600">
    {#if attribution.credit}
      <p class="font-medium text-stone-700">{attribution.credit}</p>
    {/if}
    {#if attribution.verifiedSource && attribution.enteredSource}
      <p class="text-xs text-stone-600">Family-entered source: {attribution.enteredSource}</p>
    {/if}
    {#if attribution.linkLabel && attribution.url}
      <a
        href={attribution.url}
        rel="external noopener noreferrer"
        class="inline-flex items-center gap-1.5 font-semibold text-teal-800 underline decoration-teal-700/40 underline-offset-2 transition-colors hover:text-teal-950 hover:decoration-teal-800"
      >
        <Icon name="link" class="h-3.5 w-3.5 shrink-0" />
        {attribution.linkLabel}
      </a>
    {/if}
  </div>
{/if}
