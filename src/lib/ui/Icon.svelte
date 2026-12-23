<script lang="ts">
  import { ICON_PATHS, type IconName } from './icons';

  let {
    name,
    class: className = 'h-4 w-4 shrink-0',
    strokeWidth = 1.85
  }: {
    name: IconName;
    class?: string;
    strokeWidth?: number;
  } = $props();
</script>

<svg
  aria-hidden="true"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  class={className}
>
  {#each ICON_PATHS[name] as d (d)}
    <path {d} />
  {/each}
</svg>
