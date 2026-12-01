<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  let ready = $state(false);
  onMount(() => { ready = true; });
  let error = $state('');
  let busy = $state(false);
  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy) return;
    const formData = new FormData(event.currentTarget as HTMLFormElement);
    const email = String(formData.get('email') ?? '');
    const password = String(formData.get('password') ?? '');
    busy = true;
    error = '';
    try {
      const response = await fetch('/api/auth/sign-in/email', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      if (!response.ok) { error = 'Unable to sign in. Check your details or try again later.'; return; }
      window.location.assign('/dashboard');
    } catch { error = 'Unable to sign in. Please try again.'; }
    finally { busy = false; }
  }
</script>
<svelte:head><title>Sign in · Fleck Home Hub</title></svelte:head>
<main class="mx-auto max-w-md px-6 py-12">
  <a href={resolve('/display')} class="text-teal-700">← Family display</a>
  <h1 class="mt-8 text-3xl font-bold">Sign in</h1>
  <form onsubmit={submit} class="mt-8 grid gap-5">
    <label class="grid gap-2">Email <input name="email" type="email" autocomplete="username" required class="rounded-xl border border-gray-400 bg-white px-4 py-3" /></label>
    <label class="grid gap-2">Password <input name="password" type="password" autocomplete="current-password" required class="rounded-xl border border-gray-400 bg-white px-4 py-3" /></label>
    {#if error}<p role="alert" class="text-red-800">{error}</p>{/if}
    <button type="submit" disabled={busy || !ready} class="rounded-xl bg-teal-700 px-5 py-3 font-semibold text-white">{busy ? 'Signing in…' : 'Sign in'}</button>
  </form>
  <p class="mt-6 text-sm">Have a username from your parent? <a class="font-semibold text-teal-800 underline" href={resolve('/sign-in/child')}>Child sign-in</a></p>
</main>
