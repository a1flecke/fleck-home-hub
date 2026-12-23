<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    description = '',
    eyebrow = '',
    actions,
    subnav
  }: {
    title: string;
    description?: string;
    eyebrow?: string;
    actions?: Snippet;
    subnav?: Snippet;
  } = $props();
</script>

<header class="space-y-4">
  <div class="flex flex-wrap items-end justify-between gap-4">
    <div class="min-w-0">
      {#if eyebrow}
        <p class="mb-1 text-xs font-semibold tracking-wider text-teal-800 uppercase">{eyebrow}</p>
      {/if}
      <h1 class="text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">{title}</h1>
      {#if description}
        <p class="mt-1.5 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">{description}</p>
      {/if}
    </div>
    {#if actions}
      <div class="flex flex-wrap items-center gap-2">
        {@render actions()}
      </div>
    {/if}
  </div>
  {#if subnav}
    <div>
      {@render subnav()}
    </div>
  {/if}
</header>
