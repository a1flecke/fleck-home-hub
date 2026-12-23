<script lang="ts">
  import { resolve } from '$app/paths';
  import Icon from '../lib/ui/Icon.svelte';
  import { buttonClasses, cardClasses } from '../lib/ui/styles';

  let { data } = $props();
</script>

<svelte:head>
  <title>Fleck Home Hub</title>
  <meta name="description" content="A welcoming place for the household." />
</svelte:head>

{#if data.firstRun}
  <main class="mx-auto flex min-h-[85dvh] max-w-4xl items-center px-5 py-10 sm:py-16">
    <div
      class="w-full overflow-hidden rounded-3xl border border-teal-900/20 bg-gradient-to-br from-teal-950 via-teal-900 to-teal-950 px-7 py-10 text-white shadow-[var(--shadow-float)] sm:px-12 sm:py-14"
    >
      <div class="inline-flex items-center gap-2.5 rounded-full border border-teal-700/60 bg-teal-900/70 px-3.5 py-1.5 text-sm font-semibold text-teal-100">
        <span class="inline-flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-teal-950">
          <Icon name="home" class="h-3.5 w-3.5 shrink-0" />
        </span>
        Fleck Home Hub
      </div>
      <h1 class="mt-6 max-w-xl font-[var(--font-display)] text-4xl font-bold tracking-tight text-white sm:text-5xl">
        Welcome to your family’s home hub
      </h1>
      <p class="mt-4 max-w-xl text-lg leading-relaxed text-teal-50/90">
        Keep track of who’s doing what, what’s for dinner, and what’s coming up. Give everyone a place to see their day.
      </p>
      <div class="mt-8 flex flex-wrap items-center gap-4">
        <a
          class="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-base font-bold text-teal-950 shadow-sm transition-colors hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          href={resolve('/setup')}
        >
          Set up our family
          <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
        </a>
      </div>
      <p class="mt-6 text-sm leading-relaxed text-teal-100/85">
        Have your one-time setup code handy. You can invite family and try things out at your own pace.
      </p>
    </div>
  </main>
{:else}
  <main class="mx-auto max-w-5xl px-5 py-12 sm:py-16">
    <div class="max-w-2xl">
      <div class="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-teal-50/90 px-3 py-1 text-xs font-semibold tracking-wider text-teal-900 uppercase">
        <Icon name="home" class="h-3.5 w-3.5 shrink-0" />
        Fleck Home Hub
      </div>
      <h1 class="mt-4 text-4xl font-bold tracking-tight text-stone-950 sm:text-5xl">Welcome home</h1>
      <p class="mt-4 max-w-xl text-lg leading-relaxed text-stone-600">
        A shared space for the people and plans that make a home.
      </p>
      <div class="mt-7 flex flex-wrap items-center gap-3">
        <a class={buttonClasses('primary', 'lg')} href={resolve('/sign-in')}>
          Sign in
          <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
        </a>
      </div>
    </div>

    <section aria-label="Sample family display" class="mt-12 grid gap-4 sm:grid-cols-3">
      <article class={cardClasses('default', 'default')}>
        <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
          <Icon name="calendar" class="h-5 w-5 shrink-0" />
        </div>
        <h2 class="mt-4 text-lg font-bold text-stone-950">Today</h2>
        <p class="mt-1.5 text-sm leading-relaxed text-stone-600">Sample event: family walk</p>
      </article>
      <article class={cardClasses('warm', 'default')}>
        <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
          <Icon name="sun" class="h-5 w-5 shrink-0" />
        </div>
        <h2 class="mt-4 text-lg font-bold text-stone-950">Weather</h2>
        <p class="mt-1.5 text-sm leading-relaxed text-stone-700">Sample forecast: sunny</p>
      </article>
      <article class={cardClasses('default', 'default')}>
        <div class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
          <Icon name="utensils" class="h-5 w-5 shrink-0" />
        </div>
        <h2 class="mt-4 text-lg font-bold text-stone-950">Dinner</h2>
        <p class="mt-1.5 text-sm leading-relaxed text-stone-600">Sample meal: vegetable pasta</p>
      </article>
    </section>

    <p class="mt-8 text-sm text-stone-500">This preview contains example data only.</p>
  </main>
{/if}
