<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { appShellNavItems, isNavItemActive, shouldShowAppShell } from '../lib/navigation/app-shell';

  let { data, children } = $props();
  let showShell = $derived(Boolean(data.shell && shouldShowAppShell(page.url.pathname)));
  let navItems = $derived(data.shell ? appShellNavItems(data.shell.role) : []);

  // Observable navigation state for browser tests and assistive tooling: `loading` while a
  // client-side navigation is in flight, `idle` once SvelteKit has rendered it and finished its
  // focus reset (afterNavigate runs last). Absent until hydration, and always absent without
  // JavaScript. See docs/testing-and-frontend.md.
  beforeNavigate(({ willUnload }) => {
    if (!willUnload) document.documentElement.dataset.navigation = 'loading';
  });
  afterNavigate(() => {
    document.documentElement.dataset.navigation = 'idle';
  });
  onMount(() => {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {
        // Registration requires HTTPS and a supported browser; the paste workflow still works.
      });
    }
  });
</script>

{#if showShell}
  <header class="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur">
    <div class="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:px-5">
      <nav aria-label="Primary navigation" class="flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        {#each navItems as item (item.href)}
          {@const active = isNavItemActive(item.href, page.url.pathname)}
          <a
            href={resolve(item.href)}
            aria-current={active ? 'page' : undefined}
            class={active
              ? 'inline-flex min-h-10 items-center rounded-xl bg-teal-50 px-3 py-1.5 font-semibold text-teal-900'
              : 'inline-flex min-h-10 items-center rounded-xl px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-100 hover:text-teal-900'}
          >{item.label}</a>
        {/each}
      </nav>
      {#if data.shell}
        {@const remindersActive = page.url.pathname === '/notifications' || page.url.pathname.startsWith('/notifications/')}
        <a
          href={resolve('/notifications')}
          aria-current={remindersActive ? 'page' : undefined}
          aria-label={data.shell.attentionCount > 0 ? `Reminders (${data.shell.attentionCount})` : 'Reminders'}
          class={remindersActive
            ? 'inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-900'
            : 'inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-100 hover:text-teal-900'}
        >
          <span>Reminders</span>
          {#if data.shell.attentionCount > 0}
            <span class="inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-xs font-bold text-white">{data.shell.attentionCount}</span>
          {/if}
        </a>
      {/if}
    </div>
  </header>
{/if}

{@render children()}
