<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import Badge from '../../lib/ui/Badge.svelte';
  import Card from '../../lib/ui/Card.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, segmentedTabClasses } from '../../lib/ui/styles';
  import type { PageData } from './$types';

  type FormResult = {
    message: string;
    requestId?: string;
    input?: { name: string; description: string; targetDate: string; shared: boolean };
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let recoveredName = $state<HTMLInputElement>();
  onMount(() => {
    if (recoveredName?.hasAttribute('data-recovery-focus') && document.activeElement === document.body) {
      recoveredName.focus();
    }
  });
  let description = $derived(form?.input?.description ?? '');
</script>

<svelte:head><title>Family lists · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-5xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  <PageHeader title="Family lists" description="Shared checklists for trips, events, and household routines.">
    {#snippet subnav()}
      {#if data.role === 'parent'}
        <SegmentedNav ariaLabel="Lists navigation">
          <a href={resolve('/lists')} aria-current="page" class={segmentedTabClasses(true)}>Your lists</a>
          <a href={resolve('/lists/templates')} class={segmentedTabClasses(false)}>Choose a template</a>
        </SegmentedNav>
      {/if}
    {/snippet}
  </PageHeader>

  {#if form?.message}
    <Notice tone="alert" class="mt-4">{form.message}</Notice>
  {/if}

  <div class={data.role === 'parent' ? 'mt-6 grid gap-6 lg:grid-cols-3 lg:items-start' : 'mt-6'}>
    <section aria-labelledby="your-lists-heading" class={data.role === 'parent' ? 'lg:col-span-2' : ''}>
      <div class="flex items-center gap-2">
        <h2 id="your-lists-heading" class="text-xl font-bold text-stone-950">Your lists</h2>
        <Badge tone="neutral">{data.lists.length}</Badge>
      </div>

      {#if data.lists.length === 0}
        <EmptyState icon="list-checks" description="No lists yet." compact class="mt-3" />
      {:else}
        <div class="mt-3 grid gap-3">
          {#each data.lists as list (list.id)}
            <Card as="article" padding="compact" class="transition-colors hover:border-teal-300/80">
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="min-w-0 flex-1">
                  <h3 class="text-base font-bold text-stone-950">
                    <a
                      class="inline-flex items-center gap-2 break-words text-teal-900 underline decoration-teal-700/35 underline-offset-2 hover:text-teal-700 hover:decoration-teal-700"
                      href={resolve('/lists/[id]', { id: list.id })}
                    >
                      <Icon name="list-checks" class="h-4 w-4 shrink-0 text-teal-700" />
                      <span>{list.name}</span>
                    </a>
                  </h3>
                  <p class="mt-1.5 text-xs font-medium text-stone-600">
                    {list.archived ? 'Archived · ' : ''}{list.shared ? 'Shared with family' : 'Parents only'}{list.targetDate ? ` · ${list.targetDate}` : ''}
                  </p>
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  {#if list.archived}
                    <Badge tone="neutral">Archived</Badge>
                  {/if}
                  <Badge tone={list.shared ? 'primary' : 'parent'}>
                    {list.shared ? 'Shared' : 'Parents'}
                  </Badge>
                </div>
              </div>
            </Card>
          {/each}
        </div>
      {/if}
    </section>

    {#if data.role === 'parent'}
      <Card ariaLabelledby="create-list-heading">
        <h2 id="create-list-heading" class="text-lg font-bold text-stone-950">Create a list</h2>
        <form method="POST" action="?/create" aria-label="Create a family list" class="mt-4 grid gap-3.5">
          <input type="hidden" name="requestId" value={form?.requestId || data.requestId} />
          <label>
            List name
            <input
              bind:this={recoveredName}
              data-recovery-focus={form?.input ? '' : undefined}
              name="name"
              required
              maxlength="120"
              placeholder="Weekend camping, School backpack…"
              defaultValue={form?.input?.name ?? ''}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            />
          </label>
          <label>
            Description (optional)
            <textarea
              name="description"
              maxlength="1000"
              rows="2"
              bind:value={description}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            ></textarea>
          </label>
          <label>
            Target date (optional)
            <input
              name="targetDate"
              type="date"
              defaultValue={form?.input?.targetDate ?? ''}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            />
          </label>
          <label class="flex min-h-10 items-center gap-2.5 text-sm font-medium text-stone-800">
            <input
              class="h-4 w-4 rounded"
              type="checkbox"
              name="shared"
              value="yes"
              defaultChecked={form?.input?.shared ?? false}
            />
            <span>Share with family</span>
          </label>
          <p class="text-xs text-stone-500">Lists are private to parents unless shared.</p>
          <button class={buttonClasses('primary', 'md')}>Create list</button>
        </form>
      </Card>
    {/if}
  </div>
</main>
