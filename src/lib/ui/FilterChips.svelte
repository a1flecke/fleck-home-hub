<script lang="ts">
  import type { Snippet } from 'svelte';

  let {
    ariaLabel,
    class: className = '',
    children
  }: {
    ariaLabel: string;
    class?: string;
    children: Snippet;
  } = $props();
</script>

<nav aria-label={ariaLabel} class={`hub-scroll-rail flex flex-wrap items-center gap-2 ${className}`.trim()}>
  {@render children()}
</nav>
