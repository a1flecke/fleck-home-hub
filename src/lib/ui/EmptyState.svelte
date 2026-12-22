<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';
  import type { IconName } from './icons';

  let {
    icon,
    title,
    description,
    actions,
    compact = false,
    class: className = ''
  }: {
    icon?: IconName;
    title?: string;
    description: string;
    actions?: Snippet;
    compact?: boolean;
    class?: string;
  } = $props();
</script>

<div
  class={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300/90 bg-stone-50/70 text-center ${compact ? 'px-4 py-6' : 'px-6 py-10'} ${className}`.trim()}
>
  {#if icon}
    <div
      class={`mb-3 inline-flex items-center justify-center rounded-full border border-stone-200/90 bg-white text-stone-500 shadow-2xs ${compact ? 'h-9 w-9' : 'h-11 w-11'}`}
    >
      <Icon name={icon} class={compact ? 'h-4 w-4 shrink-0' : 'h-5 w-5 shrink-0'} />
    </div>
  {/if}
  {#if title}
    <h2 class={`font-semibold text-stone-900 ${compact ? 'text-sm' : 'text-base'}`}>{title}</h2>
  {/if}
  <p class={`max-w-md text-sm leading-relaxed text-stone-600 ${title ? 'mt-1' : ''}`}>{description}</p>
  {#if actions}
    <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
      {@render actions()}
    </div>
  {/if}
</div>
