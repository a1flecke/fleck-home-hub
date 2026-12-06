<script lang="ts">
  import { resolve } from '$app/paths';
  import Card from '../../lib/ui/Card.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import Disclosure from '../calendar/Disclosure.svelte';
  import { pinCategories, pinCategoryLabels } from '../../lib/pinboard/domain';
  import type { PageData } from './$types';

  type PinError = { id: string; title: string; body: string; category: string; visibility: string; pinned: boolean };
  type FormResult = { message?: string; pinError?: PinError };

  const notices: Record<string, string> = {
    added: 'Reference note pinned.',
    saved: 'Reference note updated.',
    removed: 'Reference note removed.'
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();

  const filterHref = (category: string, q: string): '/pinboard' | `/pinboard?${string}` => {
    const parts: string[] = [];
    if (category) parts.push(`category=${encodeURIComponent(category)}`);
    if (q) parts.push(`q=${encodeURIComponent(q)}`);
    return parts.length ? `/pinboard?${parts.join('&')}` : '/pinboard';
  };

  const action = (name: string) => {
    const parts: string[] = [];
    if (data.selectedCategory) parts.push(`category=${encodeURIComponent(data.selectedCategory)}`);
    if (data.query) parts.push(`q=${encodeURIComponent(data.query)}`);
    return parts.length ? `?/${name}&${parts.join('&')}` : `?/${name}`;
  };

  let addError = $derived(form?.pinError && !form.pinError.id ? form.pinError : undefined);
</script>

<svelte:head><title>Pinboard · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-4xl px-5 py-8 text-stone-900">
  <PageHeader
    title="Household Pinboard"
    description="Shared family reference notes—Wi-Fi details, emergency contacts, school info, and household essentials."
  />

  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {:else if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status" class="mt-5">{notices[data.notice]}</Notice>
  {/if}

  <form method="GET" class="mt-6 flex flex-wrap items-end gap-3" aria-label="Search pinboard">
    <label class="min-w-48 flex-1">
      Search notes
      <input name="q" type="search" defaultValue={data.query} placeholder="Wi-Fi, doctor, school..." class="mt-1 block w-full rounded-lg border p-3" />
    </label>
    {#if data.selectedCategory}<input type="hidden" name="category" value={data.selectedCategory} />{/if}
    <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Search</button>
    {#if data.query || data.selectedCategory}
      <a href={resolve('/pinboard')} class="px-3 py-3 text-sm font-semibold text-teal-800 underline">Clear</a>
    {/if}
  </form>

  <nav aria-label="Filter notes by category" class="mt-4 flex flex-wrap items-center gap-2">
    <a
      href={resolve(filterHref('', data.query))}
      aria-current={!data.selectedCategory ? 'true' : undefined}
      class={`rounded-full border px-3 py-1.5 text-sm font-semibold ${!data.selectedCategory ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-300 bg-white text-stone-800'}`}
    >All</a>
    {#each pinCategories as category (category)}
      <a
        href={resolve(filterHref(category, data.query))}
        aria-current={data.selectedCategory === category ? 'true' : undefined}
        class={`rounded-full border px-3 py-1.5 text-sm font-semibold ${data.selectedCategory === category ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-300 bg-white text-stone-800'}`}
      >{pinCategoryLabels[category]}</a>
    {/each}
  </nav>

  {#if data.role === 'parent'}
    <Disclosure class="mt-6 rounded-2xl bg-white p-5 shadow-sm" expanded={!!addError}>
      <summary class="cursor-pointer text-xl font-bold">Add a reference note</summary>
      <form method="POST" action={action('save')} class="mt-4 grid gap-3">
        <label>Title<input name="title" required maxlength="120" defaultValue={addError?.title ?? ''} placeholder="Guest Wi-Fi" class="mt-1 block w-full rounded-lg border p-3" /></label>
        <div class="grid gap-3 sm:grid-cols-2">
          <label>Category
            <select name="category" class="mt-1 block w-full rounded-lg border p-3">
              {#each pinCategories as category (category)}
                <option value={category} selected={(addError?.category ?? 'general') === category}>{pinCategoryLabels[category]}</option>
              {/each}
            </select>
          </label>
          <label>Who can see this?
            <select name="visibility" class="mt-1 block w-full rounded-lg border p-3">
              <option value="family" selected={(addError?.visibility ?? 'family') === 'family'}>Whole family</option>
              <option value="parents" selected={addError?.visibility === 'parents'}>Parents only</option>
            </select>
          </label>
        </div>
        <label>Details<textarea name="body" required rows="4" maxlength="4000" class="mt-1 block w-full rounded-lg border p-3">{addError?.body ?? ''}</textarea></label>
        <label class="flex items-center gap-3"><input type="checkbox" name="pinned" defaultChecked={addError?.pinned ?? false} class="h-5 w-5" />Pin to top</label>
        <div><button class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">Save note</button></div>
      </form>
    </Disclosure>
  {/if}

  <section aria-label="Pinned reference notes" class="mt-6 grid gap-4 md:grid-cols-2">
    {#each data.pins as pin (pin.id)}
      {@const editErr = form?.pinError?.id === pin.id ? form.pinError : undefined}
      <Card>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-xl font-bold">{pin.title}</h2>
          <span class="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">{pinCategoryLabels[pin.category]}</span>
          {#if pin.pinned}<span class="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">Pinned</span>{/if}
          {#if pin.visibility === 'parents'}<span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">Parents only</span>{/if}
        </div>
        <p class="mt-3 whitespace-pre-line text-sm text-stone-800">{pin.body}</p>

        {#if data.role === 'parent'}
          <Disclosure class="mt-4" expanded={!!editErr}>
            <summary class="cursor-pointer font-semibold">Edit note</summary>
            <form method="POST" action={action('save')} class="mt-3 grid gap-3">
              <input type="hidden" name="id" value={pin.id} />
              <label>Title<input name="title" required maxlength="120" defaultValue={editErr?.title ?? pin.title} class="mt-1 block w-full rounded-lg border p-3" /></label>
              <label>Category
                <select name="category" class="mt-1 block w-full rounded-lg border p-3">
                  {#each pinCategories as category (category)}
                    <option value={category} selected={(editErr?.category ?? pin.category) === category}>{pinCategoryLabels[category]}</option>
                  {/each}
                </select>
              </label>
              <label>Who can see this?
                <select name="visibility" class="mt-1 block w-full rounded-lg border p-3">
                  <option value="family" selected={(editErr?.visibility ?? pin.visibility) === 'family'}>Whole family</option>
                  <option value="parents" selected={(editErr?.visibility ?? pin.visibility) === 'parents'}>Parents only</option>
                </select>
              </label>
              <label>Details<textarea name="body" required rows="4" maxlength="4000" class="mt-1 block w-full rounded-lg border p-3">{editErr?.body ?? pin.body}</textarea></label>
              <label class="flex items-center gap-3"><input type="checkbox" name="pinned" defaultChecked={editErr?.pinned ?? pin.pinned} class="h-5 w-5" />Pin to top</label>
              <div><button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Save changes</button></div>
            </form>
          </Disclosure>
          <form method="POST" action={action('remove')} class="mt-3">
            <input type="hidden" name="id" value={pin.id} />
            <button class="rounded-xl border border-rose-300 px-3.5 py-2 text-sm font-semibold text-rose-800">Remove note</button>
          </form>
        {/if}
      </Card>
    {:else}
      <Card class="md:col-span-2">
        <p class="text-stone-700">No reference notes here yet.</p>
      </Card>
    {/each}
  </section>
</main>
