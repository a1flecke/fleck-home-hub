<script lang="ts">
  import { resolve } from '$app/paths';

  type FormResult = { email?: string; message?: string };
  let { form }: { form: FormResult | null } = $props();
</script>
<svelte:head><title>Sign in · Fleck Home Hub</title></svelte:head>
<main class="mx-auto max-w-md px-6 py-12">
  <a href={resolve('/display')} class="text-teal-700">← Family display</a>
  <h1 class="mt-8 text-3xl font-bold">Sign in</h1>
  <form method="POST" class="mt-8 grid gap-5">
    <label class="grid gap-2">Email <input name="email" type="email" autocomplete="username" required defaultValue={form?.email ?? ''} class="rounded-xl border border-gray-400 bg-white px-4 py-3" /></label>
    <label class="grid gap-2">Password <input name="password" type="password" autocomplete="current-password" required class="rounded-xl border border-gray-400 bg-white px-4 py-3" /></label>
    {#if form?.message}<p role="alert" class="text-red-800">{form.message}</p>{/if}
    <button type="submit" class="rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white">Sign in</button>
  </form>
  <p class="mt-6 text-sm">Have a username from your parent? <a class="font-semibold text-teal-800 underline" href={resolve('/sign-in/child')}>Child sign-in</a></p>
</main>
