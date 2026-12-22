<script lang="ts">
  import type { Snippet } from 'svelte';
  import { cardClasses, type CardPadding, type CardTone } from './styles';

  let {
    as = 'section',
    tone = 'default',
    padding = 'default',
    id,
    class: className = '',
    ariaLabel,
    ariaLabelledby,
    children
  }: {
    as?: 'section' | 'article' | 'div';
    tone?: CardTone;
    padding?: CardPadding;
    id?: string;
    class?: string;
    ariaLabel?: string;
    ariaLabelledby?: string;
    children: Snippet;
  } = $props();
</script>

<svelte:element
  this={as}
  {id}
  aria-label={ariaLabel}
  aria-labelledby={ariaLabelledby}
  class={`${cardClasses(tone, padding)} ${className}`.trim()}
>
  {@render children()}
</svelte:element>
