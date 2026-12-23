<script lang="ts">
  import { resolve } from '$app/paths';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import { buttonClasses, inputClasses } from '../../../lib/ui/styles';

  let { data, form } = $props();
  let signedIn = $derived(data.signedIn || form?.signedIn === true);
</script>

<svelte:head>
  <title>Pair a display · Fleck Home Hub</title>
</svelte:head>

<div class="flex min-h-dvh items-center justify-center bg-gradient-to-b from-[#faf8f1] via-[#f7f4eb] to-[#eef3f0] px-5 py-12">
  <main class="w-full max-w-md rounded-3xl border border-stone-200/90 bg-white/95 p-8 shadow-[var(--shadow-float)] sm:p-10">
    <div class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-teal-200/80 bg-teal-50 text-teal-800">
      <Icon name="tv" class="h-7 w-7" strokeWidth={1.75} />
    </div>
    <h1 class="mt-5 text-center text-2xl font-bold tracking-tight text-stone-950 sm:text-3xl">
      Pair this display
    </h1>

    {#if signedIn}
      <Notice tone="warning" class="mt-6 text-center">
        This device is signed in to a household account. A display must not hold a personal sign-in,
        so sign out first, then return to this page.
      </Notice>
      <form method="POST" action={resolve('/sign-out')} class="mt-6">
        <button class={`w-full ${buttonClasses('secondary', 'lg')}`}>
          <Icon name="log-out" class="h-4 w-4" />
          Sign out of this account
        </button>
      </form>
    {:else}
      <p class="mt-3 text-center text-sm leading-relaxed text-stone-600 sm:text-base">
        A parent creates a one-time pairing code under
        <strong class="font-semibold text-stone-900">Household displays</strong> in settings. The
        code expires after 10 minutes and works once.
      </p>

      {#if form?.message}
        <Notice tone="alert" class="mt-5">{form.message}</Notice>
      {/if}

      <form method="POST" class="mt-6 space-y-5" autocomplete="off">
        <label class="grid gap-2 text-sm font-semibold text-stone-800">
          Pairing code
          <input
            name="code"
            required
            maxlength="64"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            placeholder="XXXX-XXXX-XXXX-XXXX"
            class={`${inputClasses(Boolean(form?.message))} py-3 text-center font-mono text-lg tracking-wider uppercase`}
          />
        </label>
        <button class={`w-full ${buttonClasses('primary', 'lg')}`}>
          Pair this display
        </button>
      </form>
    {/if}
  </main>
</div>
