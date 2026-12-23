<script lang="ts">
  import { resolve } from '$app/paths';
  import Disclosure from '../../calendar/Disclosure.svelte';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import {
    buttonClasses,
    cardClasses,
    chipClasses,
    inputClasses,
    segmentedTabClasses,
    type BadgeTone
  } from '../../../lib/ui/styles';
  import RecipeCredit from '../../../lib/meals/RecipeCredit.svelte';
  import { mealTypeLabels, mealTypes, type MealType } from '../../../lib/meals/meal-types';
  import type { PageData } from './$types';

  type RecipeError = {
    id: string;
    title: string;
    mealType: string;
    servings: string;
    ingredients: string;
    notes: string;
    source: string;
    recipeUrl: string;
    tags: string;
  };
  type ScheduleError = { id: string; date: string; mealType: string; time: string; shared: boolean };
  type FormResult = { message?: string; recipeError?: RecipeError; scheduleError?: ScheduleError };

  const notices: Record<string, string> = {
    added: 'Recipe saved to your Recipe Box.',
    saved: 'Recipe updated.',
    removed: 'Recipe removed.'
  };

  let { data, form }: { data: PageData; form: FormResult | null } = $props();

  const filterHref = (q: string, tag: string, type: string): '/meals/recipes' | `/meals/recipes?${string}` => {
    const parts: string[] = [];
    if (q) parts.push(`q=${encodeURIComponent(q)}`);
    if (tag) parts.push(`tag=${encodeURIComponent(tag)}`);
    if (type) parts.push(`type=${encodeURIComponent(type)}`);
    return parts.length ? `/meals/recipes?${parts.join('&')}` : '/meals/recipes';
  };

  const action = (name: string) => {
    const parts: string[] = [];
    if (data.query) parts.push(`q=${encodeURIComponent(data.query)}`);
    if (data.tag) parts.push(`tag=${encodeURIComponent(data.tag)}`);
    if (data.selectedType) parts.push(`type=${encodeURIComponent(data.selectedType)}`);
    return parts.length ? `?/${name}&${parts.join('&')}` : `?/${name}`;
  };

  function mealTypeTone(type: MealType): BadgeTone {
    if (type === 'breakfast') return 'parent';
    if (type === 'lunch') return 'primary';
    if (type === 'snack') return 'neutral';
    return 'warning';
  }

  let addError = $derived(form?.recipeError && !form.recipeError.id ? form.recipeError : undefined);
</script>

<svelte:head><title>Recipe Box · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Recipe Box"
    description="Save household favorite recipes with ingredients, links, and tags, then schedule them onto any day."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Meals navigation">
        <a href={resolve('/meals')} class={segmentedTabClasses(false)}>Weekly plan</a>
        <a href={resolve('/meals/recipes')} aria-current="page" class={segmentedTabClasses(true)}>Recipe Box</a>
        {#if data.role === 'parent'}
          <a href={resolve('/meals/again')} class={segmentedTabClasses(false)}>Plan it again from a recent meal</a>
          <a href={resolve('/meals/shop')} class={segmentedTabClasses(false)}>Shop the week</a>
        {/if}
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {:else if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status" class="mt-5">{notices[data.notice]}</Notice>
  {/if}

  <div class={`${cardClasses('default', 'compact')} mt-6`}>
    <form method="GET" class="flex flex-wrap items-end gap-3" aria-label="Search Recipe Box">
      <label class="min-w-48 flex-1">
        Search recipes
        <input
          name="q"
          type="search"
          defaultValue={data.query}
          placeholder="Title, ingredient, or tag"
          class={`mt-1 ${inputClasses()}`}
        />
      </label>
      <label class="min-w-36">
        Meal type
        <select name="type" class={`mt-1 ${inputClasses()}`}>
          <option value="" selected={!data.selectedType}>All types</option>
          {#each mealTypes as type (type)}
            <option value={type} selected={data.selectedType === type}>{mealTypeLabels[type]}</option>
          {/each}
        </select>
      </label>
      {#if data.tag}<input type="hidden" name="tag" value={data.tag} />{/if}
      <div class="flex flex-wrap items-center gap-2">
        <button class={buttonClasses('primary', 'md')}>
          <Icon name="search" class="h-4 w-4 shrink-0" />
          Search
        </button>
        {#if data.query || data.tag || data.selectedType}
          <a href={resolve('/meals/recipes')} class={buttonClasses('ghost', 'md')}>Clear</a>
        {/if}
      </div>
    </form>

    {#if data.allTags.length}
      <nav aria-label="Filter recipes by tag" class="mt-3.5 flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-3.5">
        <a
          href={resolve(filterHref(data.query, '', data.selectedType))}
          aria-current={!data.tag ? 'true' : undefined}
          class={chipClasses(!data.tag)}
        >All tags</a>
        {#each data.allTags as tag (tag)}
          <a
            href={resolve(filterHref(data.query, tag, data.selectedType))}
            aria-current={data.tag === tag ? 'true' : undefined}
            class={chipClasses(data.tag === tag)}
          >#{tag}</a>
        {/each}
      </nav>
    {/if}
  </div>

  {#if data.role === 'parent'}
    <Disclosure class={`${cardClasses('default', 'compact')} mt-5`} expanded={!!addError}>
      <summary class="text-base font-bold text-stone-950 sm:text-lg">Add a recipe</summary>
      <form method="POST" action={action('save')} class="mt-4 grid gap-4 border-t border-stone-200/80 pt-4">
        <label class="block">
          Recipe title
          <input name="title" required maxlength="120" defaultValue={addError?.title ?? ''} class={`mt-1.5 ${inputClasses()}`} />
        </label>
        <div class="grid gap-3.5 sm:grid-cols-2">
          <label class="block">
            Meal type
            <select name="mealType" class={`mt-1.5 ${inputClasses()}`}>
              {#each mealTypes as type (type)}
                <option value={type} selected={(addError?.mealType ?? 'dinner') === type}>{mealTypeLabels[type]}</option>
              {/each}
            </select>
          </label>
          <label class="block">
            Servings (optional)
            <input name="servings" type="number" min="1" max="100" defaultValue={addError?.servings ?? ''} class={`mt-1.5 ${inputClasses()}`} />
          </label>
        </div>
        <label class="block">
          Tags (optional, comma-separated)
          <input name="tags" maxlength="200" defaultValue={addError?.tags ?? ''} placeholder="quick, kid-friendly, grilling" class={`mt-1.5 ${inputClasses()}`} />
        </label>
        <label class="block">
          Ingredients (one per line)
          <textarea name="ingredients" rows="4" maxlength="5000" class={`mt-1.5 ${inputClasses()}`}>{addError?.ingredients ?? ''}</textarea>
        </label>
        <label class="block">
          Private notes (optional)
          <textarea name="notes" rows="2" maxlength="1000" class={`mt-1.5 ${inputClasses()}`}>{addError?.notes ?? ''}</textarea>
        </label>
        <div class="grid gap-3.5 sm:grid-cols-2">
          <label class="block">
            Recipe source (optional)
            <input name="source" maxlength="120" defaultValue={addError?.source ?? ''} class={`mt-1.5 ${inputClasses()}`} />
          </label>
          <label class="block">
            Recipe link (optional)
            <input name="recipeUrl" type="url" maxlength="2048" defaultValue={addError?.recipeUrl ?? ''} class={`mt-1.5 ${inputClasses()}`} />
          </label>
        </div>
        <div>
          <button class={buttonClasses('primary', 'md')}>Save recipe</button>
        </div>
      </form>
    </Disclosure>
  {/if}

  <section aria-label="Saved recipes" class="mt-6 grid gap-4">
    {#each data.recipes as recipe (recipe.id)}
      {@const editErr = form?.recipeError?.id === recipe.id ? form.recipeError : undefined}
      {@const schedErr = form?.scheduleError?.id === recipe.id ? form.scheduleError : undefined}
      <Card>
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-lg font-bold tracking-tight text-stone-950 sm:text-xl">{recipe.title}</h2>
            <Badge tone={mealTypeTone(recipe.mealType)}>{mealTypeLabels[recipe.mealType]}</Badge>
          </div>
          {#if recipe.servings}
            <span class="inline-flex items-center gap-1 text-xs font-medium text-stone-600">
              <Icon name="users" class="h-3.5 w-3.5 shrink-0 text-stone-500" />
              Serves {recipe.servings}
            </span>
          {/if}
        </div>

        {#if recipe.tagList.length}
          <div class="mt-2.5 flex flex-wrap gap-1.5">
            {#each recipe.tagList as tag (tag)}
              <a
                href={resolve(filterHref(data.query, tag, data.selectedType))}
                class="inline-flex items-center rounded-full border border-teal-200/80 bg-teal-50/80 px-2.5 py-0.5 text-xs font-semibold text-teal-900 transition-colors hover:bg-teal-100"
              >#{tag}</a>
            {/each}
          </div>
        {/if}

        <RecipeCredit source={recipe.source} recipeUrl={recipe.recipeUrl} />

        {#if recipe.ingredients}
          <p class="mt-3 whitespace-pre-line rounded-xl border border-stone-200/75 bg-stone-50/60 px-3.5 py-2.5 text-sm leading-relaxed text-stone-800">
            {recipe.ingredients}
          </p>
        {/if}
        {#if recipe.notes}
          <p class="mt-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-amber-950">
            {recipe.notes}
          </p>
        {/if}

        {#if data.role === 'parent'}
          <div class="mt-4 border-t border-stone-200/80 pt-3.5">
            <div class="divide-y divide-stone-200/75 overflow-hidden rounded-xl border border-stone-200/85 bg-stone-50/40">
              <Disclosure class="px-3.5 py-2.5" expanded={!!schedErr}>
                <summary class="min-h-8 text-sm font-semibold text-teal-900">Schedule this meal</summary>
                <form method="POST" action={action('schedule')} class="mt-3 grid gap-3.5 pb-1 sm:grid-cols-2">
                  <input type="hidden" name="id" value={recipe.id} />
                  <input type="hidden" name="submissionKey" value={data.submissionKey} />
                  <label class="block">
                    Date
                    <input name="date" type="date" required defaultValue={schedErr?.date ?? data.today} class={`mt-1.5 ${inputClasses()}`} />
                  </label>
                  <label class="block">
                    Meal type
                    <select name="mealType" class={`mt-1.5 ${inputClasses()}`}>
                      {#each mealTypes as type (type)}
                        <option value={type} selected={(schedErr?.mealType || recipe.mealType) === type}>{mealTypeLabels[type]}</option>
                      {/each}
                    </select>
                  </label>
                  <label class="block">
                    Serving time (optional)
                    <input name="time" type="time" defaultValue={schedErr?.time ?? ''} class={`mt-1.5 ${inputClasses()}`} />
                  </label>
                  <label class="flex min-h-11 cursor-pointer items-center gap-3 self-end rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800">
                    <input name="shared" type="checkbox" defaultChecked={schedErr?.shared ?? true} class="h-5 w-5 shrink-0" />
                    Share on family display
                  </label>
                  <div class="sm:col-span-2">
                    <button class={buttonClasses('primary', 'md')}>Schedule meal</button>
                  </div>
                </form>
              </Disclosure>

              <Disclosure class="px-3.5 py-2.5" expanded={!!editErr}>
                <summary class="min-h-8 text-sm font-semibold text-stone-800">Edit recipe</summary>
                <form method="POST" action={action('save')} class="mt-3 grid gap-3.5 pb-1">
                  <input type="hidden" name="id" value={recipe.id} />
                  <label class="block">
                    Recipe title
                    <input name="title" required maxlength="120" defaultValue={editErr?.title ?? recipe.title} class={`mt-1.5 ${inputClasses()}`} />
                  </label>
                  <div class="grid gap-3.5 sm:grid-cols-2">
                    <label class="block">
                      Meal type
                      <select name="mealType" class={`mt-1.5 ${inputClasses()}`}>
                        {#each mealTypes as type (type)}
                          <option value={type} selected={(editErr?.mealType ?? recipe.mealType) === type}>{mealTypeLabels[type]}</option>
                        {/each}
                      </select>
                    </label>
                    <label class="block">
                      Servings (optional)
                      <input name="servings" type="number" min="1" max="100" defaultValue={editErr?.servings ?? (recipe.servings ?? '')} class={`mt-1.5 ${inputClasses()}`} />
                    </label>
                  </div>
                  <label class="block">
                    Tags (optional, comma-separated)
                    <input name="tags" maxlength="200" defaultValue={editErr?.tags ?? recipe.tags} class={`mt-1.5 ${inputClasses()}`} />
                  </label>
                  <label class="block">
                    Ingredients
                    <textarea name="ingredients" rows="4" maxlength="5000" class={`mt-1.5 ${inputClasses()}`}>{editErr?.ingredients ?? recipe.ingredients}</textarea>
                  </label>
                  <label class="block">
                    Private notes (optional)
                    <textarea name="notes" rows="2" maxlength="1000" class={`mt-1.5 ${inputClasses()}`}>{editErr?.notes ?? (recipe.notes ?? '')}</textarea>
                  </label>
                  <div class="grid gap-3.5 sm:grid-cols-2">
                    <label class="block">
                      Recipe source (optional)
                      <input name="source" maxlength="120" defaultValue={editErr?.source ?? (recipe.source ?? '')} class={`mt-1.5 ${inputClasses()}`} />
                    </label>
                    <label class="block">
                      Recipe link (optional)
                      <input name="recipeUrl" type="url" maxlength="2048" defaultValue={editErr?.recipeUrl ?? (recipe.recipeUrl ?? '')} class={`mt-1.5 ${inputClasses()}`} />
                    </label>
                  </div>
                  <div>
                    <button class={buttonClasses('secondary', 'md')}>Save changes</button>
                  </div>
                </form>
              </Disclosure>
            </div>

            <form method="POST" action={action('remove')} class="mt-3">
              <input type="hidden" name="id" value={recipe.id} />
              <button class={buttonClasses('danger', 'sm')}>Remove recipe</button>
            </form>
          </div>
        {/if}
      </Card>
    {:else}
      <EmptyState
        icon="utensils"
        title="No recipes found"
        description="No recipes match this filter yet."
      >
        {#snippet actions()}
          {#if data.query || data.tag || data.selectedType}
            <a href={resolve('/meals/recipes')} class={buttonClasses('soft', 'sm')}>Clear filters</a>
          {/if}
        {/snippet}
      </EmptyState>
    {/each}
  </section>
</main>
