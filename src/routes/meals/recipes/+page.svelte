<script lang="ts">
  import { resolve } from '$app/paths';
  import Disclosure from '../../calendar/Disclosure.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { segmentedTabClasses } from '../../../lib/ui/styles';
  import RecipeCredit from '../../../lib/meals/RecipeCredit.svelte';
  import { mealTypeLabels, mealTypes } from '../../../lib/meals/meal-types';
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

  let addError = $derived(form?.recipeError && !form.recipeError.id ? form.recipeError : undefined);
</script>

<svelte:head><title>Recipe Box · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-4xl px-5 py-8 text-stone-900">
  <SegmentedNav ariaLabel="Meals navigation" class="mb-5">
    <a href={resolve('/meals')} class={segmentedTabClasses(false)}>Weekly plan</a>
    <a href={resolve('/meals/recipes')} aria-current="page" class={segmentedTabClasses(true)}>Recipe Box</a>
    {#if data.role === 'parent'}
      <a href={resolve('/meals/again')} class={segmentedTabClasses(false)}>Plan it again from a recent meal</a>
      <a href={resolve('/meals/shop')} class={segmentedTabClasses(false)}>Shop the week</a>
    {/if}
  </SegmentedNav>

  <PageHeader
    title="Recipe Box"
    description="Save household favorite recipes with ingredients, links, and tags, then schedule them onto any day."
  />

  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {:else if data.notice && Object.hasOwn(notices, data.notice)}
    <Notice tone="status" class="mt-5">{notices[data.notice]}</Notice>
  {/if}

  <form method="GET" class="mt-6 flex flex-wrap items-end gap-3" aria-label="Search Recipe Box">
    <label class="min-w-48 flex-1">
      Search recipes
      <input name="q" type="search" defaultValue={data.query} placeholder="Title, ingredient, or tag" class="mt-1 block w-full rounded-lg border p-3" />
    </label>
    <label>
      Meal type
      <select name="type" class="mt-1 block rounded-lg border p-3">
        <option value="" selected={!data.selectedType}>All types</option>
        {#each mealTypes as type (type)}
          <option value={type} selected={data.selectedType === type}>{mealTypeLabels[type]}</option>
        {/each}
      </select>
    </label>
    {#if data.tag}<input type="hidden" name="tag" value={data.tag} />{/if}
    <button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Filter</button>
    {#if data.query || data.tag || data.selectedType}
      <a href={resolve('/meals/recipes')} class="px-3 py-3 text-sm font-semibold text-teal-800 underline">Clear</a>
    {/if}
  </form>

  {#if data.allTags.length}
    <nav aria-label="Filter recipes by tag" class="mt-4 flex flex-wrap items-center gap-2">
      <a
        href={resolve(filterHref(data.query, '', data.selectedType))}
        aria-current={!data.tag ? 'true' : undefined}
        class={`rounded-full border px-3 py-1 text-sm font-semibold ${!data.tag ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-300 bg-white text-stone-800'}`}
      >All tags</a>
      {#each data.allTags as tag (tag)}
        <a
          href={resolve(filterHref(data.query, tag, data.selectedType))}
          aria-current={data.tag === tag ? 'true' : undefined}
          class={`rounded-full border px-3 py-1 text-sm font-semibold ${data.tag === tag ? 'border-teal-700 bg-teal-700 text-white' : 'border-stone-300 bg-white text-stone-800'}`}
        >#{tag}</a>
      {/each}
    </nav>
  {/if}

  {#if data.role === 'parent'}
    <Disclosure class="mt-6 rounded-2xl bg-white p-5 shadow-sm" expanded={!!addError}>
      <summary class="cursor-pointer text-xl font-bold">Add a recipe</summary>
      <form method="POST" action={action('save')} class="mt-4 grid gap-3">
        <label>Recipe title<input name="title" required maxlength="120" defaultValue={addError?.title ?? ''} class="mt-1 block w-full rounded-lg border p-3" /></label>
        <div class="grid gap-3 sm:grid-cols-2">
          <label>Meal type
            <select name="mealType" class="mt-1 block w-full rounded-lg border p-3">
              {#each mealTypes as type (type)}
                <option value={type} selected={(addError?.mealType ?? 'dinner') === type}>{mealTypeLabels[type]}</option>
              {/each}
            </select>
          </label>
          <label>Servings (optional)<input name="servings" type="number" min="1" max="100" defaultValue={addError?.servings ?? ''} class="mt-1 block w-full rounded-lg border p-3" /></label>
        </div>
        <label>Tags (optional, comma-separated)<input name="tags" maxlength="200" defaultValue={addError?.tags ?? ''} placeholder="quick, kid-friendly, grilling" class="mt-1 block w-full rounded-lg border p-3" /></label>
        <label>Ingredients (one per line)<textarea name="ingredients" rows="4" maxlength="5000" class="mt-1 block w-full rounded-lg border p-3">{addError?.ingredients ?? ''}</textarea></label>
        <label>Private notes (optional)<textarea name="notes" rows="2" maxlength="1000" class="mt-1 block w-full rounded-lg border p-3">{addError?.notes ?? ''}</textarea></label>
        <div class="grid gap-3 sm:grid-cols-2">
          <label>Recipe source (optional)<input name="source" maxlength="120" defaultValue={addError?.source ?? ''} class="mt-1 block w-full rounded-lg border p-3" /></label>
          <label>Recipe link (optional)<input name="recipeUrl" type="url" maxlength="2048" defaultValue={addError?.recipeUrl ?? ''} class="mt-1 block w-full rounded-lg border p-3" /></label>
        </div>
        <div><button class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">Save recipe</button></div>
      </form>
    </Disclosure>
  {/if}

  <section aria-label="Saved recipes" class="mt-6 grid gap-4">
    {#each data.recipes as recipe (recipe.id)}
      {@const editErr = form?.recipeError?.id === recipe.id ? form.recipeError : undefined}
      {@const schedErr = form?.scheduleError?.id === recipe.id ? form.scheduleError : undefined}
      <Card>
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-xl font-bold">{recipe.title}</h2>
          <span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">{mealTypeLabels[recipe.mealType]}</span>
          {#if recipe.servings}<span class="text-sm text-stone-600">Serves {recipe.servings}</span>{/if}
        </div>
        {#if recipe.tagList.length}
          <div class="mt-2 flex flex-wrap gap-1.5">
            {#each recipe.tagList as tag (tag)}
              <a href={resolve(filterHref(data.query, tag, data.selectedType))} class="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">#{tag}</a>
            {/each}
          </div>
        {/if}
        <RecipeCredit source={recipe.source} recipeUrl={recipe.recipeUrl} />
        {#if recipe.ingredients}<p class="mt-2 whitespace-pre-line text-sm">{recipe.ingredients}</p>{/if}
        {#if recipe.notes}<p class="mt-2 text-sm text-stone-700">{recipe.notes}</p>{/if}

        {#if data.role === 'parent'}
          <Disclosure class="mt-4" expanded={!!schedErr}>
            <summary class="cursor-pointer font-semibold text-teal-800">Schedule this meal</summary>
            <form method="POST" action={action('schedule')} class="mt-3 grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={recipe.id} />
              <input type="hidden" name="submissionKey" value={data.submissionKey} />
              <label>Date<input name="date" type="date" required defaultValue={schedErr?.date ?? data.today} class="mt-1 block w-full rounded-lg border p-3" /></label>
              <label>Meal type
                <select name="mealType" class="mt-1 block w-full rounded-lg border p-3">
                  {#each mealTypes as type (type)}
                    <option value={type} selected={(schedErr?.mealType || recipe.mealType) === type}>{mealTypeLabels[type]}</option>
                  {/each}
                </select>
              </label>
              <label>Serving time (optional)<input name="time" type="time" defaultValue={schedErr?.time ?? ''} class="mt-1 block w-full rounded-lg border p-3" /></label>
              <label class="flex items-center gap-3 self-end py-2"><input name="shared" type="checkbox" defaultChecked={schedErr?.shared ?? true} class="h-5 w-5" />Share on family display</label>
              <div class="sm:col-span-2"><button class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">Schedule meal</button></div>
            </form>
          </Disclosure>

          <Disclosure class="mt-3" expanded={!!editErr}>
            <summary class="cursor-pointer font-semibold">Edit recipe</summary>
            <form method="POST" action={action('save')} class="mt-3 grid gap-3">
              <input type="hidden" name="id" value={recipe.id} />
              <label>Recipe title<input name="title" required maxlength="120" defaultValue={editErr?.title ?? recipe.title} class="mt-1 block w-full rounded-lg border p-3" /></label>
              <div class="grid gap-3 sm:grid-cols-2">
                <label>Meal type
                  <select name="mealType" class="mt-1 block w-full rounded-lg border p-3">
                    {#each mealTypes as type (type)}
                      <option value={type} selected={(editErr?.mealType ?? recipe.mealType) === type}>{mealTypeLabels[type]}</option>
                    {/each}
                  </select>
                </label>
                <label>Servings (optional)<input name="servings" type="number" min="1" max="100" defaultValue={editErr?.servings ?? (recipe.servings ?? '')} class="mt-1 block w-full rounded-lg border p-3" /></label>
              </div>
              <label>Tags (optional, comma-separated)<input name="tags" maxlength="200" defaultValue={editErr?.tags ?? recipe.tags} class="mt-1 block w-full rounded-lg border p-3" /></label>
              <label>Ingredients<textarea name="ingredients" rows="4" maxlength="5000" class="mt-1 block w-full rounded-lg border p-3">{editErr?.ingredients ?? recipe.ingredients}</textarea></label>
              <label>Private notes (optional)<textarea name="notes" rows="2" maxlength="1000" class="mt-1 block w-full rounded-lg border p-3">{editErr?.notes ?? (recipe.notes ?? '')}</textarea></label>
              <div class="grid gap-3 sm:grid-cols-2">
                <label>Recipe source (optional)<input name="source" maxlength="120" defaultValue={editErr?.source ?? (recipe.source ?? '')} class="mt-1 block w-full rounded-lg border p-3" /></label>
                <label>Recipe link (optional)<input name="recipeUrl" type="url" maxlength="2048" defaultValue={editErr?.recipeUrl ?? (recipe.recipeUrl ?? '')} class="mt-1 block w-full rounded-lg border p-3" /></label>
              </div>
              <div><button class="rounded-xl border border-teal-700 px-4 py-3 font-semibold text-teal-800">Save changes</button></div>
            </form>
          </Disclosure>

          <form method="POST" action={action('remove')} class="mt-3">
            <input type="hidden" name="id" value={recipe.id} />
            <button class="rounded-xl border border-rose-300 px-3.5 py-2 text-sm font-semibold text-rose-800">Remove recipe</button>
          </form>
        {/if}
      </Card>
    {:else}
      <Card>
        <p class="text-stone-700">No recipes match this filter yet.</p>
      </Card>
    {/each}
  </section>
</main>
