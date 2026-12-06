<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cardClasses, type CardTone } from './styles';

  let {
    as = 'section',
    tone = 'default',
    class: className = '',
    ariaLabel,
    ariaLabelledby,
    children
  }: {
    as?: 'section' | 'article' | 'div';
    tone?: CardTone;
    class?: string;
    ariaLabel?: string;
    ariaLabelledby?: string;
    children: Snippet;
  } = $props();
</script>

<svelte:element this={as} aria-label={ariaLabel} aria-labelledby={ariaLabelledby} class={`${cardClasses(tone)} ${className}`.trim()}>
  {@render children()}
</svelte:element>
