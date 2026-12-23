<script lang="ts">
  import { resolve } from '$app/paths';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, inputClasses, segmentedTabClasses } from '../../../lib/ui/styles';
  import { formatMediumDate } from '../../../lib/dates/format';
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

<main class="hub-page max-w-4xl">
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
    <Card tone="subtle" ariaLabelledby="new-feed-url-heading" class="mt-5">
      <div class="flex flex-wrap items-center gap-2">
        <Icon name="link" class="h-4.5 w-4.5 shrink-0 text-teal-800" />
        <h2 id="new-feed-url-heading" class="text-lg font-bold text-teal-950">New subscription URL ({form.createdFeed.label})</h2>
        <Badge tone="primary">Read-only</Badge>
      </div>
      <p class="mt-1.5 text-sm leading-relaxed text-teal-900">
        Copy this private read-only URL into Apple Calendar, Google Calendar, or another calendar app. Anyone with this link can view your household calendar until you revoke it.
      </p>
      <label class="mt-3.5 block">
        <span class="block text-sm font-semibold text-teal-950">iCal subscription URL</span>
        <input
          type="text"
          readonly
          defaultValue={form.createdFeed.url}
          class={`${inputClasses()} mt-1.5 border-teal-300 bg-white font-mono text-xs text-stone-900 sm:text-sm`}
        />
      </label>
    </Card>
  {/if}

  <Card ariaLabelledby="outbound-feeds-heading" class="mt-6">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 id="outbound-feeds-heading" class="text-xl font-bold tracking-tight text-stone-950">Subscribe from another calendar app</h2>
        <p class="mt-1 text-sm leading-relaxed text-stone-600">
          Each link is read-only, exports active household events (without member emails, chores, or checklists), and can be revoked at any time.
        </p>
      </div>
      {#if activeTokens.length}
        <Badge tone="success">{activeTokens.length} active</Badge>
      {/if}
    </div>

    <form method="POST" action="?/createToken" class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <label class="block min-w-0">
        <span class="block text-sm font-medium text-stone-800">Link label (e.g. Apple Calendar)</span>
        <input
          name="label"
          required
          maxlength="80"
          defaultValue={form?.tokenError?.label ?? ''}
          placeholder="Family Apple Calendar"
          class={`${inputClasses(!!form?.tokenError)} mt-1.5`}
        />
      </label>
      <button class={`${buttonClasses('primary', 'md')} w-full sm:w-auto`}>Create subscription link</button>
    </form>

    {#if activeTokens.length}
      <ul class="mt-5 divide-y divide-stone-200/80 border-t border-stone-200/80">
        {#each activeTokens as token (token.id)}
          <li class="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <p class="font-semibold text-stone-950">{token.label}</p>
                <Badge tone="success">Active</Badge>
              </div>
              <p class="mt-1 text-xs text-stone-600">
                Created {formatMediumDate(token.createdAt.slice(0, 10))}{token.lastAccessedAt ? ` · Last fetched ${formatMediumDate(token.lastAccessedAt.slice(0, 10))}` : ' · Not fetched yet'}
              </p>
            </div>
            <form method="POST" action="?/revokeToken">
              <input type="hidden" name="id" value={token.id} />
              <button class={buttonClasses('danger', 'sm')}>Revoke</button>
            </form>
          </li>
        {/each}
      </ul>
    {:else}
      <EmptyState icon="link" description="No active subscription links yet." compact class="mt-5" />
    {/if}

    {#if revokedTokens.length}
      <p class="mt-4 border-t border-stone-200/70 pt-3 text-xs text-stone-500">
        Revoked links: {revokedTokens.map(t => t.label).join(', ')}
      </p>
    {/if}
  </Card>

  <Card ariaLabelledby="external-feeds-heading" class="mt-6">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 id="external-feeds-heading" class="text-xl font-bold tracking-tight text-stone-950">External .ics calendar sync</h2>
        <p class="mt-1 text-sm leading-relaxed text-stone-600">
          Pull read-only school, sports, or community calendars from a public <code class="rounded bg-stone-100 px-1 py-0.5 font-mono text-xs text-stone-800">https://</code> or <code class="rounded bg-stone-100 px-1 py-0.5 font-mono text-xs text-stone-800">webcal://</code> .ics URL. Duplicates are skipped automatically on re-sync.
        </p>
      </div>
      {#if data.externalFeeds.length}
        <Badge tone="neutral">{data.externalFeeds.length} {data.externalFeeds.length === 1 ? 'feed' : 'feeds'}</Badge>
      {/if}
    </div>

    <form method="POST" action="?/addFeed" class="mt-4 grid gap-3.5 sm:grid-cols-2">
      <label class="block">
        <span class="block text-sm font-medium text-stone-800">Feed name</span>
        <input
          name="name"
          required
          maxlength="80"
          defaultValue={form?.feedError?.name ?? ''}
          placeholder="Oak Ridge Elementary"
          class={`${inputClasses(!!form?.feedError)} mt-1.5`}
        />
      </label>
      <label class="block">
        <span class="block text-sm font-medium text-stone-800">Public .ics URL</span>
        <input
          name="url"
          type="url"
          required
          maxlength="500"
          defaultValue={form?.feedError?.url ?? ''}
          placeholder="https://example.org/school-calendar.ics"
          class={`${inputClasses(!!form?.feedError)} mt-1.5`}
        />
      </label>
      <div class="sm:col-span-2">
        <button class={`${buttonClasses('secondary', 'md')} w-full sm:w-auto`}>Add external feed</button>
      </div>
    </form>

    {#if data.externalFeeds.length}
      <ul class="mt-5 divide-y divide-stone-200/80 border-t border-stone-200/80">
        {#each data.externalFeeds as feed (feed.id)}
          <li class="flex flex-wrap items-start justify-between gap-3 py-3.5">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <p class="font-semibold text-stone-950">{feed.name}</p>
                {#if feed.lastError}
                  <Badge tone="danger">Sync issue</Badge>
                {:else if feed.lastSyncedAt}
                  <Badge tone="success">Synced</Badge>
                {:else}
                  <Badge tone="neutral">Pending sync</Badge>
                {/if}
              </div>
              <p class="mt-1 truncate font-mono text-xs text-stone-500">{feed.url}</p>
              <p class="mt-1 text-xs text-stone-600">
                {feed.lastSyncedAt ? `Last synced ${formatMediumDate(feed.lastSyncedAt.slice(0, 10))}` : 'Never synced'}
              </p>
              {#if feed.lastError}
                <p class="mt-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-900">
                  Last error: {feed.lastError}
                </p>
              {/if}
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <form method="POST" action="?/syncFeed">
                <input type="hidden" name="id" value={feed.id} />
                <button class={buttonClasses('soft', 'sm')}>
                  <Icon name="refresh" class="h-3.5 w-3.5 shrink-0" />
                  Sync now
                </button>
              </form>
              <form method="POST" action="?/removeFeed">
                <input type="hidden" name="id" value={feed.id} />
                <button class={buttonClasses('ghost', 'sm')}>Remove</button>
              </form>
            </div>
          </li>
        {/each}
      </ul>
    {:else}
      <EmptyState icon="calendar" description="No external calendar feeds configured." compact class="mt-5" />
    {/if}
  </Card>
</main>
