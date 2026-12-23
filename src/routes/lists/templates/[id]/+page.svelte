<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import Card from '../../../../lib/ui/Card.svelte';
  import Icon from '../../../../lib/ui/Icon.svelte';
  import Notice from '../../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../../lib/ui/PageHeader.svelte';
  import { buttonClasses } from '../../../../lib/ui/styles';
  import Disclosure from '../../../calendar/Disclosure.svelte';
  import type { PageData } from './$types';

  type Form = {
    message: string;
    conflict?: boolean;
    removeVersion?: number;
    draft?: { name: string; description: string; items: string; version: number };
  };

  let { data, form }: { data: PageData; form: Form | null } = $props();
  let description = $derived(form?.draft?.description ?? data.template?.description ?? '');
  let items = $derived(form?.draft?.items ?? data.template?.items.join('\n') ?? '');
  let nameInput = $state<HTMLInputElement>();
  let hydrated = $state(false);

  onMount(() => {
    hydrated = true;
    if (form?.draft && document.activeElement === document.body) nameInput?.focus();
  });
</script>

<svelte:head><title>Edit template · Family lists</title></svelte:head>

<main data-hydrated={hydrated} class="mx-auto max-w-3xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  <div class="flex flex-wrap items-center justify-between gap-2">
    <a class={buttonClasses('ghost', 'sm')} href={resolve('/lists/templates')}>
      <Icon name="arrow-left" class="h-3.5 w-3.5" />
      <span>← List templates</span>
    </a>
    {#if data.template}
      <a
        class={buttonClasses('soft', 'sm')}
        href={resolve('/lists/copy/[source]/[id]', { source: 'template', id: data.template.id })}
      >Use this template</a>
    {/if}
  </div>

  <div class="mt-3">
    <PageHeader title={data.template || form?.draft ? 'Edit template' : 'Template unavailable'} />
  </div>

  {#if form?.message}
    <Notice tone="alert" class="mt-4">{form.message}</Notice>
  {/if}
  {#if form?.conflict && data.template}
    <div class="mt-2">
      <a
        class={buttonClasses('soft', 'sm')}
        href={resolve('/lists/templates/[id]', { id: data.template.id })}
        data-sveltekit-reload
      >Reload template</a>
    </div>
  {/if}

  {#if !data.template && !form?.draft}
    <Card class="mt-5">
      <p class="text-sm text-stone-600">This template is no longer available. Choose another from your list templates.</p>
    </Card>
  {/if}

  {#if data.template || form?.draft}
    <Card class="mt-5">
      <form method="POST" action="?/update" aria-label="Edit template" class="grid gap-4">
        <input type="hidden" name="version" value={form?.draft?.version ?? data.template?.version} />
        <label>
          Template name
          <input
            bind:this={nameInput}
            name="name"
            required
            maxlength="120"
            defaultValue={form?.draft?.name ?? data.template?.name ?? ''}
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
          Items, one per line
          <textarea
            name="items"
            maxlength="61000"
            rows="8"
            bind:value={items}
            class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
          ></textarea>
        </label>
        <div>
          <button disabled={!data.template} class={buttonClasses('primary', 'md')}>Save template</button>
        </div>
      </form>
    </Card>
  {/if}

  {#if data.template}
    <Disclosure
      class="mt-4 rounded-2xl border border-stone-200/90 bg-white px-4 py-3 shadow-2xs"
      expanded={form?.removeVersion !== undefined}
    >
      <summary class="min-h-10 py-1 text-sm font-bold text-stone-900">Remove template</summary>
      <div class="mt-2 border-t border-stone-200/80 pt-3">
        <p class="text-xs text-stone-600">Lists you already made from this template will stay in Family lists.</p>
        <form method="POST" action="?/remove" aria-label="Remove template" class="mt-3">
          <input type="hidden" name="version" value={form?.removeVersion ?? data.template.version} />
          <button class={buttonClasses('danger', 'sm')}>Remove this template</button>
        </form>
      </div>
    </Disclosure>
  {/if}
</main>
