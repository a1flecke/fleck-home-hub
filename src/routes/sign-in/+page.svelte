<script lang="ts">
  import { resolve } from '$app/paths';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../lib/ui/styles';

  type FormResult = { email?: string; message?: string };
  let { form }: { form: FormResult | null } = $props();
</script>

<svelte:head><title>Sign in · Fleck Home Hub</title></svelte:head>

<main class="mx-auto flex min-h-[80dvh] max-w-md flex-col justify-center px-5 py-10">
  <a
    href={resolve('/display')}
    class="inline-flex w-fit items-center gap-1.5 rounded-lg px-1 py-1 text-sm font-semibold text-teal-800 transition-colors hover:text-teal-950"
  >
    ← Family display
  </a>

  <div class={`mt-5 ${cardClasses('default', 'spacious')}`}>
    <div class="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-800 ring-1 ring-teal-200/80">
      <Icon name="home" class="h-5 w-5 shrink-0" />
    </div>
    <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Sign in</h1>
    <p class="mt-1.5 text-sm leading-relaxed text-stone-600">Welcome back to your household hub.</p>

    <form method="POST" class="mt-7 grid gap-5">
      <label class="grid gap-1.5">
        <span>Email</span>
        <input
          name="email"
          type="email"
          autocomplete="username"
          required
          defaultValue={form?.email ?? ''}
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
          class={inputClasses()}
        />
      </label>
      {#if form?.message}
        <Notice tone="alert">{form.message}</Notice>
      {/if}
      <button type="submit" class={`w-full ${buttonClasses('primary', 'lg')}`}>Sign in</button>
    </form>

    <p class="mt-6 border-t border-stone-200/80 pt-5 text-center text-sm text-stone-600">
      Have a username from your parent?
      <a class="font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950" href={resolve('/sign-in/child')}>
        Child sign-in
      </a>
    </p>
  </div>
</main>
