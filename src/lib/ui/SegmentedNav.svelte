<script lang="ts">
  import type { Snippet } from 'svelte';
  import { segmentedTrackClasses } from './styles';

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

<nav aria-label={ariaLabel} class={`hub-scroll-rail ${segmentedTrackClasses()} ${className}`.trim()}>
  {@render children()}
</nav>
