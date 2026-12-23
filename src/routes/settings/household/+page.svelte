<script lang="ts">
  import { resolve } from '$app/paths';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../../lib/ui/styles';
  import type { PageData } from './$types';

  let {
    data,
    form
  }: {
    data: PageData;
    form: { ok?: boolean; message?: string; invitationLink?: string; role?: 'parent' | 'kid' } | null;
  } = $props();
</script>

<svelte:head><title>Household access · Fleck Home Hub</title></svelte:head>

<main class="hub-page max-w-3xl">
  <a href={resolve('/settings')} class="text-sm font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950">
    ← Settings
  </a>

  <div class="mt-5">
    <PageHeader
      title="Household access"
      description="See who can use your household and invite someone you trust."
    >
      {#snippet actions()}
        <a
          class={buttonClasses('secondary', 'sm')}
          href={resolve(`/settings/children?household=${encodeURIComponent(data.householdId)}`)}
        >
          Manage child profiles and sign-in
        </a>
      {/snippet}
    </PageHeader>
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
    <Notice tone={form.ok ? 'status' : 'alert'} class="mt-5">{form.message}</Notice>
  {/if}

  <Card class="mt-6">
    <h2 class="text-lg font-bold text-stone-950">People with access</h2>
    <ul class="mt-4 divide-y divide-stone-200/80">
      {#each data.members.filter((member) => member.disabledAt === null) as member (member.id)}
        <li class="py-4 first:pt-0 last:pb-0">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="font-medium text-stone-900">
              {member.name} · {member.role === 'parent' ? 'Parent' : 'Child'}{member.id === data.currentUserId ? ' (you)' : ''}
            </p>
            <Badge tone={member.role === 'parent' ? 'parent' : 'primary'}>
              {member.role === 'parent' ? 'Parent' : 'Child'}
            </Badge>
          </div>
          {#if member.id !== data.currentUserId}
            <details class="hub-disclosure mt-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5">
              <summary class="text-sm font-semibold text-rose-800">Disable access for {member.name}</summary>
              <p class="mt-2 text-sm leading-relaxed text-stone-600">
                {member.name} will immediately lose access to this household, even if they are signed in. Chores, earnings and history stay. If this is their only household, they will be signed out on all devices. They keep access to any other household they belong to. This cannot be undone here.
              </p>
              <form method="POST" action="?/disable&household={encodeURIComponent(data.householdId)}" class="mt-3">
                <input type="hidden" name="member" value={member.id} />
                <button class={buttonClasses('dangerSolid', 'sm')}>Confirm disable {member.name}</button>
              </form>
            </details>
          {/if}
        </li>
      {/each}
    </ul>

    {#if data.members.some((member) => member.disabledAt !== null)}
      <div class="mt-6 border-t border-stone-200/80 pt-5">
        <h3 class="text-sm font-bold tracking-wider text-stone-500 uppercase">Disabled access</h3>
        <ul class="mt-3 space-y-2">
          {#each data.members.filter((member) => member.disabledAt !== null) as member (member.id)}
            <li class="rounded-xl border border-stone-200/80 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-600">
              {member.name} · {member.role === 'parent' ? 'Parent' : 'Child'} · disabled {member.disabledAtLabel}{member.disabledByName ? ` by ${member.disabledByName}` : ''}
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </Card>

  <Card class="mt-6">
    <h2 class="text-lg font-bold text-stone-950">Invite someone</h2>
    <p class="mt-1.5 text-sm leading-relaxed text-stone-600">
      Share the private link with someone you trust. It works once and expires after seven days. They choose their own password.
    </p>
    <form
      method="POST"
      action="?/invite{data.householdId ? `&household=${encodeURIComponent(data.householdId)}` : ''}"
      class="mt-4 flex flex-wrap items-end gap-3"
    >
      <label class="grid min-w-[180px] flex-1 gap-1.5 text-sm">
        <span>Invite as</span>
        <select name="role" class={inputClasses()}>
          <option value="parent" selected={form?.role !== 'kid'}>Parent</option>
          <option value="kid" selected={form?.role === 'kid'}>Child</option>
        </select>
      </label>
      <button class={buttonClasses('primary', 'md')}>Create invitation</button>
    </form>

    {#if form?.invitationLink}
      <div class={`mt-5 ${cardClasses('subtle', 'compact')}`}>
        <p class="text-sm font-medium text-teal-950">
          Copy this link now; it will not be shown again. Anyone with it can use the invitation.
        </p>
        <label class="mt-3 grid gap-1.5 text-sm">
          <span>Invitation link</span>
          <input
            type="text"
            readonly
            autocomplete="off"
            spellcheck="false"
            defaultValue={form.invitationLink}
            class={inputClasses()}
            onfocus={(event) => event.currentTarget.select()}
            onclick={(event) => event.currentTarget.select()}
          />
        </label>
      </div>
    {/if}
  </Card>

  <Card class="mt-6">
    <h2 class="text-lg font-bold text-stone-950">Pending invitations</h2>
    {#if data.invitations.length}
      <div class="mt-4 grid gap-3">
        {#each data.invitations as invitation (invitation.id)}
          <article class="rounded-xl border border-stone-200/90 bg-stone-50/60 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="font-semibold text-stone-900">
                {invitation.role === 'parent' ? 'Parent' : 'Child'} invitation pending
              </p>
              <Badge tone="warning">Pending</Badge>
            </div>
            <p class="mt-1 text-xs text-stone-600">Expires {invitation.expiresAtLabel}</p>
            <details class="hub-disclosure mt-3 rounded-xl border border-stone-200/80 bg-white px-3.5 py-2.5">
              <summary class="text-sm font-semibold text-teal-900">Revoke invitation</summary>
              <p class="mt-2 text-sm text-stone-600">This link will stop working.</p>
              <form method="POST" action="?/revoke&household={encodeURIComponent(data.householdId)}" class="mt-3">
                <input type="hidden" name="id" value={invitation.id} />
                <button class={buttonClasses('danger', 'sm')}>Confirm revoke</button>
              </form>
            </details>
          </article>
        {/each}
      </div>
    {:else}
      <p class="mt-3 flex items-center gap-2 text-sm text-stone-500">
        <Icon name="info" class="h-4 w-4 shrink-0" />
        No pending invitations.
      </p>
    {/if}
  </Card>
</main>
