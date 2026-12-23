<script lang="ts">
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../lib/ui/styles';
  import type { PageData } from './$types';

  let {
    data,
    form
  }: {
    data: PageData;
    form: { token?: string; name?: string; email?: string; message?: string } | null;
  } = $props();
  let token = $derived(form?.token ?? '');
  let ready = $state(false);

  onMount(() => {
    if (location.hash) {
      token = location.hash.slice(1);
      void goto(resolve('/accept-invitation'), { replace: true, shallow: true });
    }
    ready = true;
  });
</script>

<svelte:head><title>Join your household · Fleck Home Hub</title></svelte:head>

<main class="mx-auto flex min-h-[80dvh] max-w-md flex-col justify-center px-5 py-10">
  <div class={cardClasses('default', 'spacious')}>
    <div class="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-800 ring-1 ring-teal-200/80">
      <Icon name="users" class="h-5 w-5 shrink-0" />
    </div>
    <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Join your household</h1>

    {#if data.success}
      <Notice tone="status" class="mt-5">Your account is ready. You can sign in now.</Notice>
      <a class={`mt-5 w-full ${buttonClasses('primary', 'lg')}`} href={resolve('/sign-in')}>
        Sign in
      </a>
    {:else}
      <p class="mt-2 text-sm leading-relaxed text-stone-600">
        Create your account with the invitation you received.
      </p>
      {#if form?.message}
        <Notice tone="alert" class="mt-5">{form.message}</Notice>
      {/if}
      <form method="POST" class="mt-6 grid gap-5">
        <input type="hidden" name="token" value={token} />
        <label class="grid gap-1.5">
          <span>Name</span>
          <input
            name="name"
            required
            defaultValue={form?.name ?? ''}
            autocomplete="name"
            class={inputClasses()}
          />
        </label>
        <label class="grid gap-1.5">
          <span>Email</span>
          <input
            name="email"
            type="email"
            required
            defaultValue={form?.email ?? ''}
            autocomplete="username"
            class={inputClasses()}
          />
        </label>
        <label class="grid gap-1.5">
          <span>Password</span>
          <input
            name="password"
            type="password"
            required
            minlength="12"
            autocomplete="new-password"
            class={inputClasses()}
          />
        </label>
        <button disabled={!ready || !token} class={`w-full ${buttonClasses('primary', 'lg')}`}>
          Create account
        </button>
        {#if ready && !token}
          <Notice tone="warning">This invitation link is missing. Ask a parent for a new one.</Notice>
        {/if}
      </form>
    {/if}
  </div>
</main>
