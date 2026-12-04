<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    title,
    description = '',
    actions
  }: {
    title: string;
    description?: string;
    actions?: Snippet;
  } = $props();
</script>

<header class="flex flex-wrap items-end justify-between gap-4">
  <div>
    <h1 class="text-3xl font-bold text-stone-900">{title}</h1>
    {#if description}<p class="mt-2 text-stone-700">{description}</p>{/if}
  </div>
  {#if actions}
    <div class="flex flex-wrap items-center gap-2">
      {@render actions()}
    </div>
  {/if}
</header>
