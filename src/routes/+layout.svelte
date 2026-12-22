<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { afterNavigate, beforeNavigate } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import {
    appShellNavItems,
    isNavItemActive,
    memberInitials,
    shouldShowAppShell
  } from '../lib/navigation/app-shell';
  import Icon from '../lib/ui/Icon.svelte';

  let { data, children } = $props();
  let showShell = $derived(Boolean(data.shell && shouldShowAppShell(page.url.pathname)));
  let navItems = $derived(data.shell ? appShellNavItems(data.shell.role) : []);
  let remindersActive = $derived(
    page.url.pathname === '/notifications' || page.url.pathname.startsWith('/notifications/')
  );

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

{#if showShell && data.shell}
  <header class="sticky top-0 z-20 h-14 border-b border-stone-200/85 bg-white/95 backdrop-blur-md">
    <div class="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
      <a
        href={resolve('/dashboard')}
        class="inline-flex min-h-10 items-center gap-2.5 rounded-xl pr-2 text-stone-950 transition-colors hover:text-teal-900"
      >
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
          <Icon name="home" class="h-4 w-4" strokeWidth={2} />
        </span>
        <span class="font-semibold tracking-tight text-stone-950">Fleck Home Hub</span>
      </a>

      <div class="flex items-center gap-2">
        <a
          href={resolve('/notifications')}
          aria-current={remindersActive ? 'page' : undefined}
          aria-label={data.shell.attentionCount > 0 ? `Reminders (${data.shell.attentionCount})` : 'Reminders'}
          class={remindersActive
            ? 'inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-1.5 text-sm font-semibold text-teal-950 ring-1 ring-inset ring-teal-200/80'
            : 'inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 hover:text-stone-950'}
        >
          <Icon name="bell" class={remindersActive ? 'h-4 w-4 text-teal-700' : 'h-4 w-4 text-stone-500'} />
          <span class="hidden sm:inline">Reminders</span>
          {#if data.shell.attentionCount > 0}
            <span class="inline-flex min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 py-0.5 text-xs font-bold tabular-nums text-white shadow-2xs">
              {data.shell.attentionCount}
            </span>
          {/if}
        </a>

        <div
          class="hidden items-center gap-2 rounded-full border border-stone-200/90 bg-stone-50/90 py-1 pr-3 pl-1 sm:inline-flex"
          title={data.shell.name}
        >
          <span
            aria-hidden="true"
            class={data.shell.role === 'parent'
              ? 'flex h-7 w-7 items-center justify-center rounded-full bg-teal-700/12 text-xs font-bold text-teal-900'
              : 'flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/15 text-xs font-bold text-amber-900'}
          >
            {memberInitials(data.shell.name)}
          </span>
          <span class="max-w-32 truncate text-xs font-semibold text-stone-800">{data.shell.name}</span>
        </div>
      </div>
    </div>
  </header>

  <nav
    aria-label="Primary navigation"
    class="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(28,36,33,0.06)] backdrop-blur-md md:sticky md:top-14 md:inset-x-auto md:bottom-auto md:z-10 md:border-t-0 md:border-b md:border-stone-200/80 md:bg-white/92 md:pb-0 md:shadow-none"
  >
    <div class="relative mx-auto max-w-6xl">
      <div class="hub-scroll-rail flex flex-nowrap items-center gap-0.5 overflow-x-auto px-2 py-1.5 sm:px-4 md:gap-1 md:px-6">
        {#each navItems as item, index (item.href)}
          {@const active = isNavItemActive(item.href, page.url.pathname)}
          {#if index > 0 && item.group === 'household' && navItems[index - 1].group === 'daily'}
            <span aria-hidden="true" class="mx-1 h-5 w-px shrink-0 bg-stone-200/90 md:mx-1.5"></span>
          {/if}
          <a
            href={resolve(item.href)}
            aria-current={active ? 'page' : undefined}
            class={active
              ? 'flex min-h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl bg-teal-50 px-2.5 py-1 text-[11px] leading-tight font-semibold whitespace-nowrap text-teal-950 ring-1 ring-inset ring-teal-200/80 transition-colors md:min-h-9 md:flex-row md:gap-1.5 md:rounded-lg md:px-2.5 md:py-1.5 md:text-[13px]'
              : 'flex min-h-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1 text-[11px] leading-tight font-medium whitespace-nowrap text-stone-600 transition-colors hover:bg-stone-100/80 hover:text-stone-950 md:min-h-9 md:flex-row md:gap-1.5 md:rounded-lg md:px-2.5 md:py-1.5 md:text-[13px]'}
          >
            <Icon
              name={item.icon}
              class={active ? 'h-4 w-4 shrink-0 text-teal-700' : 'h-4 w-4 shrink-0 text-stone-500'}
            />
            <span>{item.label}</span>
          </a>
        {/each}
      </div>
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-white/95 to-transparent md:hidden"
      ></div>
    </div>
  </nav>
{/if}

{@render children()}

{#if showShell}
  <div aria-hidden="true" class="h-20 md:hidden"></div>
{/if}
