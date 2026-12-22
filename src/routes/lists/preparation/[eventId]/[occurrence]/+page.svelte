<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { viewHeading } from '../../../../../lib/calendar/navigation';
  import Badge from '../../../../../lib/ui/Badge.svelte';
  import Card from '../../../../../lib/ui/Card.svelte';
  import Icon from '../../../../../lib/ui/Icon.svelte';
  import Notice from '../../../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../../../lib/ui/PageHeader.svelte';
  import { buttonClasses } from '../../../../../lib/ui/styles';
  import type { PageData } from './$types';

  type Form = {
    draft?: { name: string; description: string; shared: boolean; requestId: string };
    createError?: string;
    selected?: string;
    attachError?: string;
  };

  let { data, form }: { data: PageData; form: Form | null } = $props();
  let description = $derived(form?.draft?.description ?? '');
  let calendarQuery = $derived(`date=${data.calendar.date}&view=${data.calendar.view}`);
  let nameField = $state<HTMLInputElement>();
  let checklistField = $state<HTMLSelectElement>();
  let hydrated = $state(false);

  onMount(() => {
    hydrated = true;
    if (document.activeElement === document.body) {
      if (form?.createError) nameField?.focus();
      if (form?.attachError) checklistField?.focus();
    }
  });
</script>

<svelte:head><title>Event preparation · Family lists</title></svelte:head>

<main data-hydrated={hydrated} class="mx-auto max-w-3xl px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
  <a class={buttonClasses('ghost', 'sm')} href={resolve(`/calendar?${calendarQuery}`)}>
    <Icon name="arrow-left" class="h-3.5 w-3.5" />
    <span>← Back to calendar</span>
  </a>

  <div class="mt-3">
    <PageHeader
      title="Event preparation"
      description={data.event ? `${data.event.title} · ${viewHeading(data.occurrence, 'day')}` : 'This event date is no longer available.'}
    />
  </div>

  {#if data.event?.checklists.length}
    <Card tone="subtle" padding="compact" class="mt-5">
      <p class="text-xs font-semibold uppercase tracking-wide text-teal-800">Linked checklists</p>
      <ul aria-label="Linked checklists" class="mt-2 divide-y divide-teal-200/70">
        {#each data.event.checklists as list (list.id)}
          <li class="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
            <a
              class="break-words font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-700"
              href={resolve('/lists/[id]', { id: list.id })}
            >{list.name}</a>
            <Badge tone={list.total > 0 && list.completed === list.total ? 'success' : 'primary'}>
              {list.completed} of {list.total} items ready
            </Badge>
          </li>
        {/each}
      </ul>
    </Card>
  {/if}

  <div class="mt-5 grid gap-5">
    {#if data.event || form?.createError}
      <Card id="add">
        <h2 class="text-lg font-bold text-stone-950">Add preparation checklist</h2>
        {#if form?.createError}
          <Notice tone="alert" class="mt-3">{form.createError}</Notice>
        {/if}
        <form method="POST" action={`?/create&${calendarQuery}`} aria-label="Add preparation checklist" class="mt-4 grid gap-3.5">
          <input type="hidden" name="requestId" value={form?.draft?.requestId ?? data.requestId} />
          <label>
            List name
            <input
              bind:this={nameField}
              name="name"
              required
              maxlength="120"
              defaultValue={form?.draft?.name ?? ''}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            />
          </label>
          <label>
            Description (optional)
            <textarea
              name="description"
              rows="2"
              maxlength="1000"
              bind:value={description}
              class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5"
            ></textarea>
          </label>
          <label class="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-stone-800">
            <input
              type="checkbox"
              name="shared"
              value="yes"
              defaultChecked={form?.draft?.shared ?? false}
              class="h-4 w-4 rounded"
            />
            <span>Share with family</span>
          </label>
          <div>
            <button disabled={!data.event} class={buttonClasses('primary', 'md')}>Create checklist</button>
          </div>
        </form>
      </Card>
    {/if}

    {#if data.event || form?.attachError}
      <Card id="attach">
        <h2 class="text-lg font-bold text-stone-950">Attach existing checklist</h2>
        {#if form?.attachError}
          <Notice tone="alert" class="mt-3">{form.attachError}</Notice>
        {/if}
        {#if !data.choices.length}
          <p class="mt-2 text-sm text-stone-600">
            There are no unlinked lists to attach. Create one here or open a list to move its calendar link.
          </p>
        {/if}
        {#if data.choices.length || form?.selected}
          <form method="POST" action={`?/attach&${calendarQuery}`} aria-label="Attach existing checklist" class="mt-4 grid gap-3.5">
            <label>
              Checklist
              <select bind:this={checklistField} name="checklist" required class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5">
                <option value="" selected={!form?.selected}>Choose a checklist</option>
                {#if form?.selected && !data.choices.some(list => list.id === form?.selected)}
                  <option value={form.selected} selected>Previously selected checklist</option>
                {/if}
                {#each data.choices as list (list.id)}
                  <option value={list.id} selected={list.id === form?.selected}>
                    {list.name} ({list.shared ? 'shared' : 'parents only'})
                  </option>
                {/each}
              </select>
            </label>
            <div>
              <button disabled={!data.choices.length} class={buttonClasses('primary', 'md')}>Attach checklist</button>
            </div>
          </form>
        {/if}
      </Card>
    {/if}
  </div>
</main>
