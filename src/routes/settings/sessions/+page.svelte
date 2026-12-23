<script lang="ts">
  import { resolve } from '$app/paths';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import { buttonClasses } from '../../../lib/ui/styles';
  import type { PageData } from './$types';

  let { data, form }: { data: PageData; form: { ok?: boolean; message?: string } | null } = $props();
</script>

<svelte:head><title>Signed-in devices · Fleck Home Hub</title></svelte:head>

<main class="hub-page max-w-3xl">
  <a href={resolve('/settings')} class="text-sm font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950">
    ← Settings
  </a>

  <div class="mt-5">
    <PageHeader
      title="Signed-in devices"
      description="These are the devices signed in to your account. Signing a device out affects your whole account, so it applies to every household you belong to. It does not change who is a member of a household; parents manage that under Household access."
    />
  </div>

  {#if form?.message}
    <Notice tone={form.ok ? 'status' : 'alert'} class="mt-5">{form.message}</Notice>
  {/if}

  {#if data.reauthenticate}
    <Card class="mt-6">
      <div class="flex items-start gap-3">
        <span class="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-900">
          <Icon name="lock" class="h-4 w-4 shrink-0" />
        </span>
        <div>
          <h2 class="text-lg font-bold text-stone-950">Sign in again to continue</h2>
          <p class="mt-1 text-sm leading-relaxed text-stone-600">
            For your security, this page needs a recent sign-in. Sign out, then sign in again to manage your devices.
          </p>
          <form method="POST" action={resolve('/sign-out')} class="mt-4">
            <button class={buttonClasses('primary', 'md')}>Sign out</button>
          </form>
        </div>
      </div>
    </Card>
  {:else}
    <Card class="mt-6">
      <h2 class="text-lg font-bold text-stone-950">Your sessions</h2>
      <ul class="mt-4 divide-y divide-stone-200/80">
        {#each data.sessions as session (session.id)}
          <li class="py-4 first:pt-0 last:pb-0">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="min-w-0">
                <p class="font-semibold text-stone-950">
                  {session.device}{session.current ? ' · This device' : ''}
                </p>
                <p class="mt-0.5 text-sm text-stone-600">
                  Signed in {session.createdAtLabel} · expires {session.expiresAtLabel}
                </p>
              </div>
              {#if session.current}
                <Badge tone="primary">Current</Badge>
              {/if}
            </div>
            {#if !session.current}
              <details class="hub-disclosure mt-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5">
                <summary class="text-sm font-semibold text-rose-800">Sign out this device</summary>
                <p class="mt-2 text-sm text-stone-600">This device will need to sign in again.</p>
                <form method="POST" action="?/revoke" class="mt-3">
                  <input type="hidden" name="id" value={session.id} />
                  <button class={buttonClasses('dangerSolid', 'sm')}>Confirm sign out of {session.device}</button>
                </form>
              </details>
            {/if}
          </li>
        {/each}
      </ul>
    </Card>

    {#if data.sessions.length > 1}
      <Card tone="warm" class="mt-6">
        <h2 class="text-lg font-bold text-stone-950">Lost a device or unsure?</h2>
        <details class="hub-disclosure mt-3 rounded-xl border border-amber-200/90 bg-white/80 px-3.5 py-2.5">
          <summary class="text-sm font-semibold text-rose-800">Sign out all other devices</summary>
          <p class="mt-2 text-sm text-stone-600">
            Every other device will be signed out of your account and all of its households. This device stays signed in.
          </p>
          <form method="POST" action="?/revokeOthers" class="mt-3">
            <button class={buttonClasses('dangerSolid', 'sm')}>Confirm sign out of all other devices</button>
          </form>
        </details>
      </Card>
    {/if}
  {/if}
</main>
