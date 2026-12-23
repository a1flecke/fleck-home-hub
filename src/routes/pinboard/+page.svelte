<script lang="ts">
  import { resolve } from '$app/paths';
  import Badge from '../../lib/ui/Badge.svelte';
  import EmptyState from '../../lib/ui/EmptyState.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import {
    buttonClasses,
    cardClasses,
    chipClasses,
    inputClasses,
    type BadgeTone
  } from '../../lib/ui/styles';
  import { formatMediumDate } from '../../lib/dates/format';
  import Disclosure from '../calendar/Disclosure.svelte';
  import {
    pinCategories,
    pinCategoryLabels,
    type PinCategory
  } from '../../lib/pinboard/domain';
  import type { PageData } from './$types';

  type PinError = {
    id: string;
    title: string;
    body: string;
    category: string;
    visibility: string;
    pinned: boolean;
  };
  type FormResult = { message?: string; pinError?: PinError };

  const notices: Record<string, string> = {
    added: 'Reference note pinned.',
    saved: 'Reference note updated.',
    removed: 'Reference note removed.'
  };

  const categoryTones: Record<PinCategory, BadgeTone> = {
    general: 'neutral',
    emergency: 'danger',
    wifi: 'primary',
    school: 'parent',
    medical: 'primary',
    home: 'success'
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
  let hasActiveFilter = $derived(Boolean(data.query || data.selectedCategory));
</script>

<svelte:head><title>Pinboard · Fleck Home Hub</title></svelte:head>

<main class="hub-page text-stone-900">
  <PageHeader
    eyebrow="Household reference"
    title="Household Pinboard"
    description="Shared family reference notes—Wi-Fi details, emergency contacts, school info, and household essentials."
  />

  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {:else if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status" class="mt-5">{notices[data.notice]}</Notice>
  {/if}

  <section aria-label="Search and filter notes" class={`${cardClasses('default', 'compact')} mt-6 space-y-4`}>
    <form method="GET" class="flex flex-wrap items-end gap-2.5" aria-label="Search pinboard">
      <label class="min-w-52 flex-1">
        <span class="block text-xs font-semibold tracking-wide text-stone-600 uppercase">Search notes</span>
        <div class="relative mt-1.5">
          <Icon
            name="search"
            class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
          />
          <input
            name="q"
            type="search"
            defaultValue={data.query}
            placeholder="Wi-Fi, doctor, school..."
            class={`${inputClasses()} pl-10`}
          />
        </div>
      </label>
      {#if data.selectedCategory}
        <input type="hidden" name="category" value={data.selectedCategory} />
      {/if}
      <button type="submit" class={buttonClasses('secondary')}>Search</button>
      {#if hasActiveFilter}
        <a href={resolve('/pinboard')} class={buttonClasses('ghost')}>Clear</a>
      {/if}
    </form>

    <nav aria-label="Filter notes by category" class="hub-scroll-rail flex flex-wrap items-center gap-2 border-t border-stone-200/70 pt-3.5">
      <a
        href={resolve(filterHref('', data.query))}
        aria-current={!data.selectedCategory ? 'page' : undefined}
        class={chipClasses(!data.selectedCategory)}
      >All</a>
      {#each pinCategories as category (category)}
        <a
          href={resolve(filterHref(category, data.query))}
          aria-current={data.selectedCategory === category ? 'page' : undefined}
          class={chipClasses(data.selectedCategory === category)}
        >{pinCategoryLabels[category]}</a>
      {/each}
    </nav>
  </section>

  {#if data.role === 'parent'}
    <Disclosure
      class="mt-5 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
      expanded={!!addError}
    >
      <summary class="text-base font-bold text-stone-950 sm:text-lg">
        <span class="inline-flex items-center gap-2.5">
          <span class="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
            <Icon name="plus" class="h-4 w-4 shrink-0" />
          </span>
          <span>Add a reference note</span>
        </span>
      </summary>
      <form method="POST" action={action('save')} class="mt-5 grid gap-4 border-t border-stone-200/70 pt-5">
        <label class="grid gap-1.5">
          <span class="text-sm font-medium text-stone-800">Title</span>
          <input
            name="title"
            required
            maxlength="120"
            defaultValue={addError?.title ?? ''}
            placeholder="Guest Wi-Fi"
            class={inputClasses()}
          />
        </label>
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="grid gap-1.5">
            <span class="text-sm font-medium text-stone-800">Category</span>
            <select name="category" class={inputClasses()}>
              {#each pinCategories as category (category)}
                <option value={category} selected={(addError?.category ?? 'general') === category}>
                  {pinCategoryLabels[category]}
                </option>
              {/each}
            </select>
          </label>
          <label class="grid gap-1.5">
            <span class="text-sm font-medium text-stone-800">Who can see this?</span>
            <select name="visibility" class={inputClasses()}>
              <option value="family" selected={(addError?.visibility ?? 'family') === 'family'}>Whole family</option>
              <option value="parents" selected={addError?.visibility === 'parents'}>Parents only</option>
            </select>
          </label>
        </div>
        <label class="grid gap-1.5">
          <span class="text-sm font-medium text-stone-800">Details</span>
          <textarea
            name="body"
            required
            rows="4"
            maxlength="4000"
            placeholder="Add codes, addresses, phone numbers, or instructions..."
            class={inputClasses()}
          >{addError?.body ?? ''}</textarea>
        </label>
        <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5 transition-colors hover:border-stone-300 has-[:checked]:border-amber-300 has-[:checked]:bg-amber-50/80">
          <input type="checkbox" name="pinned" defaultChecked={addError?.pinned ?? false} class="h-4 w-4 rounded" />
          <span class="inline-flex items-center gap-1.5 text-sm font-medium text-stone-800">
            <Icon name="pin" class="h-3.5 w-3.5 shrink-0 text-amber-700" />
            Pin to top
          </span>
        </label>
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button type="submit" class={buttonClasses('primary')}>Save note</button>
        </div>
      </form>
    </Disclosure>
  {/if}

  <section aria-label="Pinned reference notes" class="mt-6 grid gap-4 md:grid-cols-2">
    {#each data.pins as pin (pin.id)}
      {@const editErr = form?.pinError?.id === pin.id ? form.pinError : undefined}
      <article
        class={`flex flex-col rounded-2xl border p-5 transition-shadow sm:p-6 ${
          pin.pinned
            ? 'border-amber-300/80 bg-amber-50/55 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]'
            : 'border-stone-200/90 bg-white shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]'
        }`}
      >
        <div class="flex flex-wrap items-start justify-between gap-2">
          <h2 class="text-lg font-bold tracking-tight text-stone-950">{pin.title}</h2>
          <div class="flex flex-wrap items-center gap-1.5">
            {#if pin.pinned}
              <Badge tone="warning">
                <Icon name="pin" class="h-3 w-3 shrink-0" />
                Pinned
              </Badge>
            {/if}
            <Badge tone={categoryTones[pin.category]}>{pinCategoryLabels[pin.category]}</Badge>
            {#if pin.visibility === 'parents'}
              <Badge tone="parent">
                <Icon name="lock" class="h-3 w-3 shrink-0" />
                Parents only
              </Badge>
            {/if}
          </div>
        </div>

        <p class="mt-3 flex-1 whitespace-pre-line text-sm leading-relaxed text-stone-700">{pin.body}</p>

        <p class="mt-4 text-xs font-medium text-stone-500">
          Updated <time datetime={pin.updatedAt.slice(0, 10)}>{formatMediumDate(pin.updatedAt.slice(0, 10))}</time>
        </p>

        {#if data.role === 'parent'}
          <div class={`mt-4 space-y-2 border-t pt-3.5 ${pin.pinned ? 'border-amber-200/80' : 'border-stone-200/70'}`}>
            <Disclosure expanded={!!editErr}>
              <summary class="rounded-lg py-1.5 text-sm font-semibold text-teal-800">
                <span class="inline-flex items-center gap-1.5">
                  <Icon name="edit" class="h-3.5 w-3.5 shrink-0" />
                  <span>Edit note</span>
                </span>
              </summary>
              <form method="POST" action={action('save')} class="mt-3 grid gap-3 pb-1">
                <input type="hidden" name="id" value={pin.id} />
                <label class="grid gap-1">
                  <span class="text-xs font-medium text-stone-700">Title</span>
                  <input
                    name="title"
                    required
                    maxlength="120"
                    defaultValue={editErr?.title ?? pin.title}
                    class={inputClasses()}
                  />
                </label>
                <div class="grid gap-3 sm:grid-cols-2">
                  <label class="grid gap-1">
                    <span class="text-xs font-medium text-stone-700">Category</span>
                    <select name="category" class={inputClasses()}>
                      {#each pinCategories as category (category)}
                        <option value={category} selected={(editErr?.category ?? pin.category) === category}>
                          {pinCategoryLabels[category]}
                        </option>
                      {/each}
                    </select>
                  </label>
                  <label class="grid gap-1">
                    <span class="text-xs font-medium text-stone-700">Who can see this?</span>
                    <select name="visibility" class={inputClasses()}>
                      <option value="family" selected={(editErr?.visibility ?? pin.visibility) === 'family'}>Whole family</option>
                      <option value="parents" selected={(editErr?.visibility ?? pin.visibility) === 'parents'}>Parents only</option>
                    </select>
                  </label>
                </div>
                <label class="grid gap-1">
                  <span class="text-xs font-medium text-stone-700">Details</span>
                  <textarea
                    name="body"
                    required
                    rows="4"
                    maxlength="4000"
                    class={inputClasses()}
                  >{editErr?.body ?? pin.body}</textarea>
                </label>
                <label class="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-200/90 bg-white/80 px-3 py-2 has-[:checked]:border-amber-300 has-[:checked]:bg-amber-50/80">
                  <input type="checkbox" name="pinned" defaultChecked={editErr?.pinned ?? pin.pinned} class="h-4 w-4 rounded" />
                  <span class="text-sm font-medium text-stone-800">Pin to top</span>
                </label>
                <div>
                  <button type="submit" class={buttonClasses('secondary', 'sm')}>Save changes</button>
                </div>
              </form>
            </Disclosure>

            <Disclosure>
              <summary class="rounded-lg py-1.5 text-sm font-semibold text-rose-700">
                <span class="inline-flex items-center gap-1.5">
                  <Icon name="trash" class="h-3.5 w-3.5 shrink-0" />
                  <span>Remove note</span>
                </span>
              </summary>
              <form method="POST" action={action('remove')} class="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-rose-50/80 px-3.5 py-2.5">
                <input type="hidden" name="id" value={pin.id} />
                <p class="text-xs font-medium text-rose-900">Remove this note permanently from the pinboard?</p>
                <button type="submit" class={buttonClasses('dangerSolid', 'sm')}>Remove note</button>
              </form>
            </Disclosure>
          </div>
        {/if}
      </article>
    {:else}
      <EmptyState
        icon="pin"
        title={hasActiveFilter ? 'No matching notes' : 'No reference notes yet'}
        description={
          hasActiveFilter
            ? 'Try another search term or clear your category filter to see all saved notes.'
            : data.role === 'parent'
              ? 'Save Wi-Fi passwords, emergency contacts, school details, and other household essentials.'
              : 'Your family has not shared any reference notes yet.'
        }
        class="md:col-span-2"
      >
        {#snippet actions()}
          {#if hasActiveFilter}
            <a href={resolve('/pinboard')} class={buttonClasses('secondary', 'sm')}>Clear filters</a>
          {/if}
        {/snippet}
      </EmptyState>
    {/each}
  </section>
</main>
