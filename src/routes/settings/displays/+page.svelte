<script lang="ts">
  import { resolve } from '$app/paths';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../../lib/ui/styles';

  let { data, form } = $props();
  const statusText = { active: 'Active', expired: 'Expired', revoked: 'Revoked' } as const;
  const statusTone = { active: 'success', expired: 'warning', revoked: 'neutral' } as const;
</script>

<svelte:head><title>Household displays · Fleck Home Hub</title></svelte:head>

<main class="hub-page max-w-3xl">
  <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
    <a href={resolve('/settings')} class="font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950">← Settings</a>
    <a
      href={resolve(`/display/settings?household=${encodeURIComponent(data.householdId)}`)}
      class="font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950"
    >Choose what to share</a>
  </div>

  <div class="mt-5">
    <PageHeader
      title="Household displays"
      description="A paired display shows only what you choose to share and cannot sign in, edit or open any other page. Revoke a display at any time; it stops receiving information on its next request."
    />
  </div>

  {#if data.households.length > 1}
    <form method="GET" class={`mt-5 flex flex-wrap items-end gap-3 ${cardClasses('subtle', 'compact')}`}>
      <label class="grid min-w-[200px] flex-1 gap-1.5 text-sm">
        <span>Household</span>
        <select name="household" class={inputClasses()}>
          {#each data.households as household (household.id)}
            <option value={household.id} selected={household.id === data.householdId}>{household.name}</option>
          {/each}
        </select>
      </label>
      <button class={buttonClasses('secondary', 'md')}>Show household</button>
    </form>
  {/if}

  {#if form?.message}
    <Notice tone={'ok' in form && form.ok ? 'status' : 'alert'} class="mt-5">{form.message}</Notice>
  {/if}

  {#if form && 'code' in form && form.code}
    <section
      aria-label="New pairing code"
      class="mt-6 rounded-2xl border-2 border-teal-700 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div class="flex items-center gap-2 text-teal-800">
        <Icon name="tv" class="h-5 w-5 shrink-0" />
        <h2 class="text-xl font-bold text-stone-950">Pairing code for {form.codeLabel}</h2>
      </div>
      <p class="mt-4 select-all break-all rounded-xl border border-teal-200/80 bg-teal-50/70 px-4 py-3 font-mono text-2xl tracking-wider text-teal-950">
        {form.code}
      </p>
      <p class="mt-3 text-sm leading-relaxed text-stone-600">
        Enter it on the display at <strong class="text-stone-900">/display/pair</strong>. It works once and expires in 10 minutes. This is the only time it is shown; do not paste it into chat, tickets or screenshots. Make sure the display is signed out of any personal account first.
      </p>
    </section>
  {/if}

  <Card ariaLabel="Pair a new display" class="mt-6">
    <h2 class="text-lg font-bold text-stone-950">Pair a new display</h2>
    <form
      method="POST"
      action={`?/create&household=${encodeURIComponent(data.householdId)}`}
      class="mt-4 flex flex-wrap items-end gap-3"
    >
      <label class="grid min-w-[220px] flex-1 gap-1.5 text-sm">
        <span>Display name</span>
        <input
          name="label"
          required
          maxlength="60"
          defaultValue={form && 'label' in form && typeof form.label === 'string' ? form.label : ''}
          placeholder="Kitchen screen"
          class={inputClasses()}
        />
      </label>
      <button class={buttonClasses('primary', 'md')}>Create pairing code</button>
    </form>
  </Card>

  {#if data.pending.length}
    <section aria-label="Unused pairing codes" class="mt-8">
      <h2 class="mb-3 px-1 text-sm font-bold tracking-wider text-stone-600 uppercase">Unused pairing codes</h2>
      <ul class="grid gap-3">
        {#each data.pending as item (item.id)}
          <li class={`flex flex-wrap items-center justify-between gap-3 ${cardClasses('warm', 'compact')}`}>
            <div class="min-w-0">
              <p class="font-semibold text-stone-950">{item.label}</p>
              <p class="mt-0.5 text-xs text-stone-600">Expires {item.expiresAt}</p>
            </div>
            <form method="POST" action={`?/cancel&household=${encodeURIComponent(data.householdId)}`}>
              <input type="hidden" name="id" value={item.id} />
              <button class={buttonClasses('ghost', 'sm')} aria-label={`Cancel pairing code for ${item.label}`}>
                Cancel code
              </button>
            </form>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <section aria-label="Paired displays" class="mt-8">
    <h2 class="mb-3 px-1 text-sm font-bold tracking-wider text-stone-600 uppercase">Paired displays</h2>
    {#if data.devices.length}
      <ul class="grid gap-3">
        {#each data.devices as device (device.id)}
          <li class={cardClasses('default', 'compact')} data-status={device.status}>
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <h3 class="text-base font-bold text-stone-950">{device.label}</h3>
                <p class="mt-1 text-sm text-stone-600">
                  Status: <strong class="text-stone-900">{statusText[device.status]}</strong>
                </p>
              </div>
              <Badge tone={statusTone[device.status]}>{statusText[device.status]}</Badge>
            </div>
            <div class="mt-3 grid gap-1 text-xs text-stone-600 sm:grid-cols-3">
              <p>Paired {device.pairedAt}</p>
              <p>{device.lastSeenAt ? `Last seen ${device.lastSeenAt}` : 'Not seen yet'}</p>
              {#if device.status === 'revoked'}
                <p>Revoked {device.revokedAt}</p>
              {:else}
                <p>{device.status === 'expired' ? 'Expired' : 'Expires'} {device.expiresAt}</p>
              {/if}
            </div>
            {#if device.status !== 'revoked'}
              <details class="hub-disclosure mt-4 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5">
                <summary class="text-sm font-semibold text-rose-800">Revoke {device.label}</summary>
                <form
                  method="POST"
                  action={`?/revoke&household=${encodeURIComponent(data.householdId)}`}
                  class="mt-3 grid gap-3"
                >
                  <input type="hidden" name="id" value={device.id} />
                  <p class="text-sm text-stone-600">
                    This display will show a pairing-required screen and must be paired again.
                  </p>
                  <div>
                    <button
                      class={buttonClasses('dangerSolid', 'sm')}
                      aria-label={`Confirm revoke ${device.label}`}
                    >Confirm revoke</button>
                  </div>
                </form>
              </details>
            {/if}
          </li>
        {/each}
      </ul>
    {:else}
      <EmptyState icon="tv" description="No displays are paired." compact />
    {/if}
  </section>
</main>
