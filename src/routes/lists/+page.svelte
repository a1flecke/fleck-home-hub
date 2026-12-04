<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import Card from '../../lib/ui/Card.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import { buttonClasses } from '../../lib/ui/styles';
  import type { PageData } from './$types';
  type FormResult = { message: string; requestId?: string; input?: { name: string; description: string; targetDate: string; shared: boolean } };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  let recoveredName = $state<HTMLInputElement>();
  onMount(() => {
    if (recoveredName?.hasAttribute('data-recovery-focus') && document.activeElement === document.body) recoveredName.focus();
  });
  let description = $derived(form?.input?.description ?? '');
</script>
<svelte:head><title>Family lists</title></svelte:head>
<main class="mx-auto max-w-5xl px-4 py-8 text-stone-900 sm:px-5">
  <a href={resolve('/dashboard')} class="inline-block pb-4 text-sm font-semibold text-teal-800 underline">My Day</a>
  <PageHeader title="Family lists" description="Keep track of the things your family needs to do.">
    {#snippet actions()}
      {#if data.role === 'parent'}
        <a class="inline-flex min-h-11 items-center rounded-xl border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-800" href={resolve('/lists/templates')}>Choose a template</a>
      {/if}
    {/snippet}
  </PageHeader>
  {#if form?.message}<Notice tone="alert" class="mt-4">{form.message}</Notice>{/if}

  <div class={data.role === 'parent' ? 'mt-6 grid gap-6 lg:grid-cols-3 lg:items-start' : 'mt-6'}>
    <section aria-labelledby="your-lists-heading" class={data.role === 'parent' ? 'lg:col-span-2' : ''}>
      <h2 id="your-lists-heading" class="text-xl font-bold">Your lists</h2>
      {#if data.lists.length === 0}
        <Card as="div" class="mt-3"><p class="text-stone-700">No lists yet.</p></Card>
      {:else}
        <div class="mt-3 grid gap-3">
          {#each data.lists as list (list.id)}
            <Card as="article">
              <h3 class="text-lg font-bold"><a class="text-teal-800 underline" href={resolve('/lists/[id]', { id: list.id })}>{list.name}</a></h3>
              <p class="mt-1 text-sm text-stone-700">{list.archived ? 'Archived · ' : ''}{list.shared ? 'Shared with family' : 'Parents only'}{list.targetDate ? ` · ${list.targetDate}` : ''}</p>
            </Card>
          {/each}
        </div>
      {/if}
    </section>

    {#if data.role === 'parent'}
      <Card ariaLabelledby="create-list-heading">
        <h2 id="create-list-heading" class="text-xl font-bold">Create a list</h2>
        <form method="POST" action="?/create" aria-label="Create a family list" class="mt-4 grid gap-3">
          <input type="hidden" name="requestId" value={form?.requestId || data.requestId} />
          <label>List name<input bind:this={recoveredName} data-recovery-focus={form?.input ? '' : undefined} name="name" required maxlength="120" defaultValue={form?.input?.name ?? ''} class="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-3" /></label>
          <label>Description (optional)<textarea name="description" maxlength="1000" rows="2" bind:value={description} class="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-3"></textarea></label>
          <label>Target date (optional)<input name="targetDate" type="date" defaultValue={form?.input?.targetDate ?? ''} class="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-3" /></label>
          <label class="flex min-h-11 items-center gap-3"><input class="h-5 w-5" type="checkbox" name="shared" value="yes" defaultChecked={form?.input?.shared ?? false} /> Share with family</label>
          <p class="text-sm text-stone-600">Lists are private to parents unless shared.</p>
          <button class={buttonClasses('primary')}>Create list</button>
        </form>
      </Card>
    {/if}
  </div>
</main>
