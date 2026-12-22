<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import Badge from '../../../../../lib/ui/Badge.svelte';
  import Card from '../../../../../lib/ui/Card.svelte';
  import Icon from '../../../../../lib/ui/Icon.svelte';
  import Notice from '../../../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../../../lib/ui/PageHeader.svelte';
  import { buttonClasses } from '../../../../../lib/ui/styles';
  import type { PageData } from './$types';

  type Form = {
    message: string;
    conflict: boolean;
    draft: { name: string; description: string; targetDate: string; shared: boolean; revision: string; requestId: string };
  };

  let { data, form }: { data: PageData; form: Form | null } = $props();
  let description = $derived(form?.draft.description ?? data.preview?.description ?? '');
  let nameInput = $state<HTMLInputElement>();
  let hydrated = $state(false);

  onMount(() => {
    hydrated = true;
    if (form?.draft && document.activeElement === document.body) nameInput?.focus();
  });
</script>

<svelte:head><title>Make a fresh list · Family lists</title></svelte:head>

<main data-hydrated={hydrated} class="mx-auto max-w-3xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  {#if data.source.kind === 'template'}
    <a class={buttonClasses('ghost', 'sm')} href={resolve('/lists/templates')}>
      <Icon name="arrow-left" class="h-3.5 w-3.5" />
      <span>← List templates</span>
    </a>
  {:else}
    <a class={buttonClasses('ghost', 'sm')} href={resolve('/lists')}>
      <Icon name="arrow-left" class="h-3.5 w-3.5" />
      <span>← Family lists</span>
    </a>
  {/if}

  <div class="mt-3">
    <PageHeader title="Make a fresh list" />
  </div>

  {#if form?.message}
    <Notice tone="alert" class="mt-4">{form.message}</Notice>
  {/if}
  {#if form?.conflict && data.preview}
    <div class="mt-2">
      <a
        class={buttonClasses('soft', 'sm')}
        href={resolve('/lists/copy/[source]/[id]', { source: data.source.kind, id: data.source.id })}
        data-sveltekit-reload
      >Reload preview</a>
    </div>
  {/if}

  {#if data.preview}
    <Card ariaLabelledby="copy-preview" tone="subtle" class="mt-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="copy-preview" class="text-lg font-bold text-stone-950">Preview</h2>
        <Badge tone="primary">{data.preview.items.length} {data.preview.items.length === 1 ? 'item' : 'items'}</Badge>
      </div>
      <p class="mt-1 break-words text-sm font-semibold text-teal-950">{data.preview.name}</p>
      <p class="mt-0.5 text-xs text-stone-600">Every item starts unchecked.</p>
      {#if data.preview.items.length}
        <ol class="mt-3 list-decimal space-y-1 pl-5 text-sm text-stone-800">
          {#each data.preview.items as item, index (index)}
            <li class="break-words">{item}</li>
          {/each}
        </ol>
      {/if}
    </Card>
  {:else}
    <Card class="mt-5">
      <p class="text-sm text-stone-600">This source is no longer available.</p>
    </Card>
  {/if}

  {#if data.preview || form?.draft}
    <Card class="mt-5">
      <form method="POST" action="?/create" aria-label="Create a fresh list" class="grid gap-3.5">
        <input type="hidden" name="revision" value={form?.draft.revision ?? data.preview?.revision} />
        <input type="hidden" name="requestId" value={form?.draft.requestId ?? data.requestId} />
        <div class="grid gap-3.5 sm:grid-cols-2">
          <label>
            List name
            <input
              bind:this={nameInput}
              name="name"
              required
              maxlength="120"
              defaultValue={form?.draft.name ?? data.preview?.name ?? ''}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            />
          </label>
          <label>
            Target date (optional)
            <input
              name="targetDate"
              type="date"
              defaultValue={form?.draft.targetDate ?? ''}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            />
          </label>
        </div>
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
        <label class="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-stone-800">
          <input
            class="h-4 w-4 rounded"
            type="checkbox"
            name="shared"
            value="yes"
            defaultChecked={form?.draft.shared ?? false}
          />
          <span>Share with family</span>
        </label>
        <p class="text-xs text-stone-500">Your new list is private to parents unless you share it.</p>
        <div>
          <button disabled={!data.preview} class={buttonClasses('primary', 'md')}>Create list</button>
        </div>
      </form>
    </Card>
  {/if}
</main>
