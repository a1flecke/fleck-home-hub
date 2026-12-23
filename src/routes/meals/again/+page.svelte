<script lang="ts">
  import { resolve } from '$app/paths';
  import RecipeCredit from '../../../lib/meals/RecipeCredit.svelte';
  import RecipeDetails from '../../../lib/meals/RecipeDetails.svelte';
  import type { RecipeDetails as RecipeDetailsType } from '../../../lib/meals/recipe-details';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, cardClasses, inputClasses, segmentedTabClasses } from '../../../lib/ui/styles';
  import type { PageData } from './$types';

  type Draft = { title: string; date: string; time: string; servings: number | null; ingredients: string; source: string | null; recipeUrl: string | null; recipeDetails: RecipeDetailsType | null; shared: boolean; submissionKey?: string };
  type CopyError = { sourceId: string; title: string; date: string; time: string; servings: string; ingredients: string; source: string; recipeUrl: string; submissionKey: string; shared: boolean; recipeDetails?: RecipeDetailsType | null };
  type Form = { message?: string; copyError?: CopyError; copyDraft?: CopyError; copyPreview?: Draft; gone?: boolean };
  let { data, form }: { data: PageData; form: Form | null } = $props();
  let preview = $derived(form?.copyPreview);
  let gone = $derived(Boolean(form?.gone || data.sourceMissing));
  let edit = $derived(gone ? undefined : (form?.copyError ?? form?.copyDraft ?? data.draft));
  let title = $derived(edit?.title ?? '');
  let date = $derived(edit?.date ?? data.today);
  let time = $derived(edit?.time ?? '');
  let servings = $derived(edit?.servings ?? undefined);
  let ingredients = $derived(edit?.ingredients ?? '');
  let source = $derived(edit?.source ?? '');
  let recipeUrl = $derived(edit?.recipeUrl ?? '');
  let detailsJson = $derived(edit?.recipeDetails ? JSON.stringify(edit.recipeDetails) : '');
  let sourceId = $derived(form?.copyError?.sourceId ?? form?.copyDraft?.sourceId ?? data.sourceId);
  let submissionKey = $derived(edit?.submissionKey ?? data.submissionKey);
  let search = $derived(data.query);
  let actionContext = $derived(`source=${encodeURIComponent(sourceId || data.sourceId)}&q=${encodeURIComponent(search)}`);
</script>

<svelte:head><title>Plan it again · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Plan it again"
    description="Repeat a dinner the family already enjoyed. You can check and adjust it before anything is saved."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Meals navigation">
        <a href={resolve('/meals')} class={segmentedTabClasses(false)}>Weekly plan</a>
        <a href={resolve('/meals/recipes')} class={segmentedTabClasses(false)}>Recipe Box</a>
        <a href={resolve('/meals/again')} aria-current="page" class={segmentedTabClasses(true)}>Plan it again from a recent meal</a>
        <a href={resolve('/meals/shop')} class={segmentedTabClasses(false)}>Shop the week</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  {#if form?.message}
    <Notice tone="warning" class="mt-5">{form.message}</Notice>
  {/if}
  {#if gone}
    <Notice tone="warning" class="mt-5">
      That meal is no longer available, so there is nothing to repeat. Choose another dinner below.
    </Notice>
  {/if}

  {#if !preview && !edit}
    <form
      method="GET"
      action={resolve('/meals/again')}
      aria-label="Search recent meals"
      class={`${cardClasses('default', 'compact')} mt-6 flex flex-wrap items-end gap-3`}
    >
      <label class="min-w-52 flex-1">
        Search past dinners
        <input
          name="q"
          defaultValue={search}
          maxlength="80"
          placeholder="Search by meal name or ingredient"
          class={`mt-1 ${inputClasses()}`}
        />
      </label>
      <div class="flex flex-wrap items-center gap-2">
        <button class={buttonClasses('primary', 'md')}>
          <Icon name="search" class="h-4 w-4 shrink-0" />
          Search
        </button>
        {#if search}
          <a href={resolve('/meals/again')} class={buttonClasses('ghost', 'md')}>Clear</a>
        {/if}
      </div>
    </form>

    <section aria-label="Recent meals" class="mt-6">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">
          {search ? `Meals matching “${search}”` : 'Recent household dinners'}
        </h2>
        {#if data.recent.length}
          <p class="text-sm text-stone-600">Showing up to {data.recent.length} recent meals. Choose one to preview a new plan.</p>
        {/if}
      </div>

      {#if data.recent.length}
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          {#each data.recent as meal (meal.id)}
            <article class={`${cardClasses('default', 'compact')} flex flex-col justify-between gap-4`}>
              <div>
                <h3 class="text-lg font-bold tracking-tight text-stone-950">{meal.title}</h3>
                <p class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-stone-600">
                  <time datetime={meal.date}>{meal.date}</time>
                  {#if meal.time}<span>· {meal.time}</span>{/if}
                  {#if meal.servings}<span>· serves {meal.servings}</span>{/if}
                </p>
                <RecipeCredit source={meal.source} recipeUrl={meal.recipeUrl} />
              </div>

              <div class="border-t border-stone-200/75 pt-3">
                <a
                  href={resolve(`/meals/again?source=${meal.id}&q=${encodeURIComponent(search)}`)}
                  aria-label={`Plan again: ${meal.title}`}
                  class={buttonClasses('soft', 'sm')}
                >
                  <Icon name="repeat" class="h-3.5 w-3.5 shrink-0" />
                  Plan again
                </a>
              </div>
            </article>
          {/each}
        </div>
      {:else}
        <EmptyState
          icon="utensils"
          class="mt-4"
          description={search ? 'No saved dinners match that search.' : 'No meals to repeat yet. Plan a meal first, then it will appear here.'}
        >
          {#snippet actions()}
            {#if search}
              <a href={resolve('/meals/again')} class={buttonClasses('soft', 'sm')}>Show recent dinners</a>
            {:else}
              <a href={resolve('/meals')} class={buttonClasses('soft', 'sm')}>Open weekly planner</a>
            {/if}
          {/snippet}
        </EmptyState>
      {/if}
    </section>
  {:else if preview}
    <section aria-label="Plan preview" class={`${cardClasses('default', 'default')} mt-6`}>
      <h2 class="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">Plan preview</h2>
      <p class="mt-1.5 text-sm text-stone-600">Review this new private plan. The original meal stays unchanged.</p>

      <dl class="mt-4 grid gap-3 rounded-xl border border-stone-200/80 bg-stone-50/70 p-4 text-sm sm:grid-cols-2">
        <div>
          <dt class="text-xs font-semibold tracking-wide text-stone-500 uppercase">Meal name</dt>
          <dd class="mt-0.5 font-semibold text-stone-950">{preview.title}</dd>
        </div>
        <div>
          <dt class="text-xs font-semibold tracking-wide text-stone-500 uppercase">Date</dt>
          <dd class="mt-0.5 font-semibold text-stone-950"><time datetime={preview.date}>{preview.date}</time></dd>
        </div>
        {#if preview.time}
          <div>
            <dt class="text-xs font-semibold tracking-wide text-stone-500 uppercase">Serving time</dt>
            <dd class="mt-0.5 font-medium text-stone-900">{preview.time}</dd>
          </div>
        {/if}
        {#if preview.servings}
          <div>
            <dt class="text-xs font-semibold tracking-wide text-stone-500 uppercase">Servings</dt>
            <dd class="mt-0.5 font-medium text-stone-900">{preview.servings}</dd>
          </div>
        {/if}
      </dl>

      <RecipeCredit source={preview.source} recipeUrl={preview.recipeUrl} />
      <RecipeDetails details={preview.recipeDetails} />
      {#if preview.ingredients}
        <p class="mt-3 whitespace-pre-line rounded-xl border border-stone-200/75 bg-stone-50/50 px-4 py-3 text-sm leading-relaxed text-stone-800">
          {preview.ingredients}
        </p>
      {/if}

      <form method="POST" action={`?/save&${actionContext}&date=${encodeURIComponent(preview.date)}`} aria-label="Save this plan" class="mt-5 grid gap-4">
        <input type="hidden" name="sourceId" value={sourceId} />
        <input type="hidden" name="title" value={preview.title} />
        <input type="hidden" name="date" value={preview.date} />
        <input type="hidden" name="time" value={preview.time} />
        <input type="hidden" name="servings" value={preview.servings ?? ''} />
        <input type="hidden" name="ingredients" value={preview.ingredients} />
        <input type="hidden" name="source" value={preview.source ?? ''} />
        <input type="hidden" name="recipeUrl" value={preview.recipeUrl ?? ''} />
        <input type="hidden" name="recipeDetails" value={preview.recipeDetails ? JSON.stringify(preview.recipeDetails) : ''} />
        <input type="hidden" name="submissionKey" value={preview.submissionKey ?? submissionKey} />
        <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5 text-sm font-medium text-stone-800">
          <input name="shared" type="checkbox" class="h-5 w-5 shrink-0" />
          Share this new meal on the family display
        </label>
        <div class="flex flex-wrap items-center gap-2.5">
          <button class={buttonClasses('primary', 'md')}>Save this plan</button>
          <button formaction={`?/edit&${actionContext}`} class={buttonClasses('secondary', 'md')}>Change details</button>
          <a href={resolve(`/meals?date=${data.today}`)} class={buttonClasses('ghost', 'md')}>Cancel</a>
        </div>
      </form>
    </section>
  {:else if edit}
    <section aria-label="Adjust the new plan" class={`${cardClasses('default', 'default')} mt-6`}>
      <h2 class="text-xl font-bold tracking-tight text-stone-950 sm:text-2xl">Plan again: {edit.title}</h2>
      <p class="mt-1.5 text-sm text-stone-600">Nothing is saved yet. Adjust the details, then preview the new plan.</p>
      <form method="POST" action={`?/preview&${actionContext}`} aria-label="Preview a meal plan" class="mt-5 grid gap-4">
        <input type="hidden" name="sourceId" value={sourceId} />
        <input type="hidden" name="submissionKey" value={submissionKey} />
        {#if detailsJson}<input type="hidden" name="recipeDetails" value={detailsJson} />{/if}
        <label class="block">
          Meal name
          <input name="title" required maxlength="120" defaultValue={title} class={`mt-1.5 ${inputClasses()}`} />
        </label>
        <div class="grid gap-3.5 sm:grid-cols-3">
          <label class="block">
            New date
            <input name="date" type="date" required bind:value={date} class={`mt-1.5 ${inputClasses()}`} />
          </label>
          <label class="block">
            Serving time (optional)
            <input name="time" type="time" bind:value={time} class={`mt-1.5 ${inputClasses()}`} />
          </label>
          <label class="block">
            Servings (optional)
            <input name="servings" type="number" min="1" max="100" defaultValue={servings ?? ''} class={`mt-1.5 ${inputClasses()}`} />
          </label>
        </div>
        <label class="block">
          Ingredients <span class="font-normal text-stone-500">(one per line, with quantities)</span>
          <textarea name="ingredients" maxlength="5000" bind:value={ingredients} rows="5" class={`mt-1.5 ${inputClasses()}`}></textarea>
        </label>
        <div class="grid gap-3.5 sm:grid-cols-2">
          <label class="block">
            Recipe source (optional)
            <input name="source" maxlength="120" defaultValue={source} class={`mt-1.5 ${inputClasses()}`} />
          </label>
          <label class="block">
            Recipe link (optional)
            <input name="recipeUrl" type="url" maxlength="2048" defaultValue={recipeUrl} class={`mt-1.5 ${inputClasses()}`} />
          </label>
        </div>
        <p class="text-xs leading-relaxed text-stone-600">
          The new meal is private unless you choose to share it after the preview. Its private notes are not copied.
        </p>
        <div class="flex flex-wrap items-center gap-2.5 pt-1">
          <button class={buttonClasses('primary', 'md')}>Preview plan</button>
          <a href={resolve(`/meals?date=${data.today}`)} class={buttonClasses('ghost', 'md')}>Cancel</a>
        </div>
      </form>
    </section>
  {/if}
</main>
