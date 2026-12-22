<script lang="ts">
  import { resolve } from '$app/paths';
  import Card from '../../../lib/ui/Card.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { segmentedTabClasses } from '../../../lib/ui/styles';
  import type { PageData } from './$types';

  type FormResult = {
    ok?: boolean;
    message?: string;
    createdFeed?: { label: string; url: string };
    tokenError?: { label: string };
    feedError?: { name: string; url: string };
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let activeTokens = $derived(data.tokens.filter(token => !token.revokedAt));
  let revokedTokens = $derived(data.tokens.filter(token => !!token.revokedAt));
</script>

<svelte:head><title>Calendar feeds &amp; sync · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-3xl px-5 py-8 text-stone-900">
  <PageHeader
    title="Calendar feeds &amp; sync"
    description="Subscribe to your household calendar from Apple Calendar or Google Calendar, or sync external read-only .ics feeds."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Calendar sections">
        <a href={resolve('/calendar')} class={segmentedTabClasses(false)}>Family calendar</a>
        <a href={resolve('/calendar/import')} class={segmentedTabClasses(false)}>Import calendar (.ics)</a>
        <a href={resolve('/calendar/feeds')} aria-current="page" class={segmentedTabClasses(true)}>Feeds &amp; sync</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  {#if form?.message}
    <Notice tone={form.ok ? 'status' : 'alert'} class="mt-5">{form.message}</Notice>
  {/if}

  {#if form?.createdFeed}
    <Card ariaLabelledby="new-feed-url-heading" class="mt-5 border border-teal-300 bg-teal-50">
      <h2 id="new-feed-url-heading" class="text-lg font-bold text-teal-950">New subscription URL ({form.createdFeed.label})</h2>
      <p class="mt-1 text-sm text-teal-900">Copy this private read-only URL into Apple Calendar, Google Calendar, or another calendar app. Anyone with this link can view your household calendar until you revoke it.</p>
      <label class="mt-3 block text-sm font-semibold text-teal-950">
        iCal subscription URL
        <input type="text" readonly defaultValue={form.createdFeed.url} class="mt-1 block w-full rounded-lg border border-teal-300 bg-white p-3 font-mono text-sm" />
      </label>
    </Card>
  {/if}

  <Card ariaLabelledby="outbound-feeds-heading" class="mt-6">
    <h2 id="outbound-feeds-heading" class="text-xl font-bold">Subscribe from another calendar app</h2>
    <p class="mt-1 text-sm text-stone-700">Each link is read-only, exports active household events (without member emails, chores, or checklists), and can be revoked at any time.</p>

    <form method="POST" action="?/createToken" class="mt-4 flex flex-wrap items-end gap-3">
      <label class="min-w-56 flex-1">
        Link label (e.g. Apple Calendar)
        <input name="label" required maxlength="80" defaultValue={form?.tokenError?.label ?? ''} placeholder="Family Apple Calendar" class="mt-1 block w-full rounded-lg border p-3" />
      </label>
      <button class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">Create subscription link</button>
    </form>

    {#if activeTokens.length}
      <ul class="mt-5 divide-y divide-stone-200">
        {#each activeTokens as token (token.id)}
          <li class="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p class="font-semibold">{token.label}</p>
              <p class="text-xs text-stone-600">
                Created {token.createdAt.slice(0, 10)}{token.lastAccessedAt ? ` · Last fetched ${token.lastAccessedAt.slice(0, 10)}` : ' · Not fetched yet'}
              </p>
            </div>
            <form method="POST" action="?/revokeToken">
              <input type="hidden" name="id" value={token.id} />
              <button class="rounded-xl border border-rose-300 px-3.5 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-50">Revoke</button>
            </form>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="mt-4 text-sm text-stone-600">No active subscription links yet.</p>
    {/if}

    {#if revokedTokens.length}
      <p class="mt-4 text-xs text-stone-500">Revoked links: {revokedTokens.map(t => t.label).join(', ')}</p>
    {/if}
  </Card>

  <Card ariaLabelledby="external-feeds-heading" class="mt-6">
    <h2 id="external-feeds-heading" class="text-xl font-bold">External .ics calendar sync</h2>
    <p class="mt-1 text-sm text-stone-700">Pull read-only school, sports, or community calendars from a public <code>https://</code> or <code>webcal://</code> .ics URL. Duplicates are skipped automatically on re-sync.</p>

    <form method="POST" action="?/addFeed" class="mt-4 grid gap-3">
      <label>
        Feed name
        <input name="name" required maxlength="80" defaultValue={form?.feedError?.name ?? ''} placeholder="Oak Ridge Elementary" class="mt-1 block w-full rounded-lg border p-3" />
      </label>
      <label>
        Public .ics URL
        <input name="url" type="url" required maxlength="500" defaultValue={form?.feedError?.url ?? ''} placeholder="https://example.org/school-calendar.ics" class="mt-1 block w-full rounded-lg border p-3" />
      </label>
      <div>
        <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Add external feed</button>
      </div>
    </form>

    {#if data.externalFeeds.length}
      <ul class="mt-5 divide-y divide-stone-200">
        {#each data.externalFeeds as feed (feed.id)}
          <li class="flex flex-wrap items-start justify-between gap-3 py-3">
            <div class="min-w-0 flex-1">
              <p class="font-semibold">{feed.name}</p>
              <p class="truncate text-xs text-stone-600">{feed.url}</p>
              <p class="mt-1 text-xs text-stone-600">
                {feed.lastSyncedAt ? `Last synced ${feed.lastSyncedAt.slice(0, 10)}` : 'Never synced'}
              </p>
              {#if feed.lastError}
                <p class="mt-1 text-xs font-semibold text-rose-700">Last error: {feed.lastError}</p>
              {/if}
            </div>
            <div class="flex items-center gap-2">
              <form method="POST" action="?/syncFeed">
                <input type="hidden" name="id" value={feed.id} />
                <button class="rounded-xl border border-teal-700 px-3.5 py-2 text-sm font-semibold text-teal-800">Sync now</button>
              </form>
              <form method="POST" action="?/removeFeed">
                <input type="hidden" name="id" value={feed.id} />
                <button class="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-700">Remove</button>
              </form>
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="mt-4 text-sm text-stone-600">No external calendar feeds configured.</p>
    {/if}
  </Card>
</main>
