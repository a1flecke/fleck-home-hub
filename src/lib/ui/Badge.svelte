<script lang="ts">
  import type { Snippet } from 'svelte';
  import { badgeClasses, type BadgeTone } from './styles';

  let {
    tone = 'neutral',
    class: className = '',
    children
  }: {
    tone?: BadgeTone;
    class?: string;
    children: Snippet;
  } = $props();
</script>

<span class={`${badgeClasses(tone)} ${className}`.trim()}>
  {@render children()}
</span>
