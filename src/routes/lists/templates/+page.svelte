<script lang="ts">
  import { resolve } from '$app/paths';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, segmentedTabClasses } from '../../../lib/ui/styles';
  import type { PageData } from './$types';

  let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>List templates · Family lists</title></svelte:head>

<main class="mx-auto max-w-3xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  <PageHeader title="List templates" description="Pick a reusable template to start a fresh checklist.">
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Lists navigation">
        <a href={resolve('/lists')} class={segmentedTabClasses(false)}>Your lists</a>
        <a href={resolve('/lists/templates')} aria-current="page" class={segmentedTabClasses(true)}>Choose a template</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  {#if !data.templates.length}
    <EmptyState
      icon="list-checks"
      title="No templates yet"
      description="Open a packing or preparation list and choose Save as template to use its items again."
      class="mt-6"
    >
      {#snippet actions()}
        <a class={buttonClasses('primary', 'sm')} href={resolve('/lists')}>Browse family lists</a>
      {/snippet}
    </EmptyState>
  {:else}
    <div class="mt-6 grid gap-3.5">
      {#each data.templates as template (template.id)}
        <Card as="article" ariaLabel={template.name} padding="compact">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <h2 class="break-words text-lg font-bold text-stone-950">{template.name}</h2>
            <Badge tone="neutral">{template.itemCount} {template.itemCount === 1 ? 'item' : 'items'}</Badge>
          </div>
          {#if template.description}
            <p class="mt-2 whitespace-pre-wrap break-words text-sm text-stone-600">{template.description}</p>
          {/if}
          <div class="mt-4 flex flex-wrap items-center gap-2">
            <a
              class={buttonClasses('primary', 'sm')}
              href={resolve('/lists/copy/[source]/[id]', { source: 'template', id: template.id })}
            >Use this template</a>
            <a
              class={buttonClasses('ghost', 'sm')}
              href={resolve('/lists/templates/[id]', { id: template.id })}
            >Edit template</a>
          </div>
        </Card>
      {/each}
    </div>
  {/if}
</main>
