<script lang="ts">
  import { resolve } from '$app/paths';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../../lib/ui/styles';

  let { form } = $props();
</script>

<svelte:head><title>Child sign-in · Fleck Home Hub</title></svelte:head>

<main class="mx-auto flex min-h-[80dvh] max-w-md flex-col justify-center px-5 py-10">
  <a
    href={resolve('/sign-in')}
    class="inline-flex w-fit items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-semibold text-teal-800 transition-colors hover:text-teal-950"
  >
    <Icon name="arrow-left" class="h-4 w-4 shrink-0" />
    Back to sign-in
  </a>

  <div class={`mt-5 ${cardClasses('default', 'spacious')}`}>
    <div class="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-900 ring-1 ring-amber-200/80">
      <Icon name="sparkles" class="h-5 w-5 shrink-0" />
    </div>
    <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Child sign-in</h1>
    <p class="mt-1.5 text-sm leading-relaxed text-stone-600">
      Use the username and password your parent gave you to see your day.
    </p>

    {#if form?.message}
      <Notice tone="alert" class="mt-5">{form.message}</Notice>
    {/if}

    <form method="POST" aria-label="Child sign-in" class="mt-6 grid gap-5">
      <label class="grid gap-1.5">
        <span>Username</span>
        <input
          name="username"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          required
          maxlength="32"
          defaultValue={form?.username ?? ''}
          class={inputClasses()}
        />
      </label>
      <label class="grid gap-1.5">
        <span>Password</span>
        <input
          name="password"
          type="password"
          autocomplete="current-password"
          required
          maxlength="128"
          class={inputClasses()}
        />
      </label>
      <button type="submit" class={`w-full ${buttonClasses('primary', 'lg')}`}>Sign in</button>
    </form>
  </div>
</main>
