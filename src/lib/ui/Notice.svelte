<script lang="ts">
  import type { Snippet } from 'svelte';
  import { noticeClasses, noticeRole, type NoticeTone } from './styles';

  let { tone = 'status', class: className = '', children }: { tone?: NoticeTone; class?: string; children: Snippet } = $props();
</script>

<p role={noticeRole(tone)} class={`${noticeClasses(tone)} ${className}`.trim()}>
  {@render children()}
</p>
