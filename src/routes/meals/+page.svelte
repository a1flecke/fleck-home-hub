<script lang="ts">
  import { resolve } from '$app/paths';
  import Disclosure from '../calendar/Disclosure.svelte';
  import MealForm from './MealForm.svelte';
  import IngredientForm from './IngredientForm.svelte';
  import IngredientReview from './IngredientReview.svelte';
  import { ingredientLines } from '../../lib/grocery/domain';
  import type { IngredientReview as IngredientReviewData } from '../../lib/grocery/handoff';
  import { mealTypeLabels, type MealType } from '../../lib/meals/meal-types';
  import RecipeCredit from '../../lib/meals/RecipeCredit.svelte';
  import RecipeDetails from '../../lib/meals/RecipeDetails.svelte';
  import type { RecipeDetails as RecipeDetailsType } from '../../lib/meals/recipe-details';
  import { recipeAttribution } from '../../lib/meals/recipe-link';
  import Badge from '../../lib/ui/Badge.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, cardClasses, inputClasses, segmentedTabClasses, type BadgeTone } from '../../lib/ui/styles';
  import type { PageData } from './$types';

  type MealError = { id: string; title: string; date: string; time: string; servings: string; ingredients: string; notes: string; source: string; recipeUrl: string; recipeDetails?: RecipeDetailsType | null; suggestedTitle?: string; shared: boolean; submissionKey?: string; mode?: string };
  type RecipeDraft = { recipeUrl: string; title: string; date: string; time?: string; servings?: string; ingredients?: string; notes?: string; source?: string; recipeDetails?: RecipeDetailsType | null; suggestedTitle?: string; shared?: boolean; submissionKey: string; mode: string };
  type Form = { message?: string; mealError?: MealError; moveError?: { id: string; date: string }; removeError?: string; ingredientError?: { id: string; selections: string[] }; ingredientReview?: IngredientReviewData; recipeLinkError?: { recipeUrl: string }; recipeDraft?: RecipeDraft };

  let { data, form }: { data: PageData; form: Form | null } = $props();
  let selectedDate = $derived(data.date);
  let draft = $derived(form?.recipeDraft ?? (form?.mealError && !form.mealError.id && form.mealError.mode === 'recipeLink' ? form.mealError : undefined));
  let newMeal = $derived(form?.mealError && !form.mealError.id && form.mealError.mode !== 'recipeLink' ? form.mealError : undefined);
  let isWarningNotice = $derived(
    Boolean(
      form?.mealError ||
        form?.moveError ||
        form?.removeError ||
        form?.ingredientError ||
        form?.recipeLinkError ||
        (form?.message && /^(Unable|Could not|Enter|Choose|Request|This meal|Check|Recipe details can only)/i.test(form.message))
    )
  );

  function mealTypeTone(type: MealType): BadgeTone {
    if (type === 'breakfast') return 'parent';
    if (type === 'lunch') return 'primary';
    if (type === 'snack') return 'neutral';
    return 'warning';
  }
</script>

<svelte:head><title>Meals · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="What's cooking?"
    description={data.role === 'parent'
      ? 'Plan meals for the week, save family favorites, and hand off ingredients to groceries.'
      : 'See what is planned for family meals this week.'}
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Meals navigation">
        <a href={resolve('/meals')} aria-current="page" class={segmentedTabClasses(true)}>Weekly plan</a>
        <a href={resolve('/meals/recipes')} class={segmentedTabClasses(false)}>Recipe Box</a>
        {#if data.role === 'parent'}
          <a href={resolve('/meals/again')} class={segmentedTabClasses(false)}>Plan it again from a recent meal</a>
          <a href={resolve(`/meals/shop?week=${data.weekStart}`)} class={segmentedTabClasses(false)}>Shop the week</a>
        {/if}
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  <div class={`${cardClasses('default', 'compact')} mt-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between`}>
    <div class="space-y-2.5">
      <p class="text-base font-bold tracking-tight text-stone-950 sm:text-lg" aria-live="polite">{data.weekLabel}</p>
      <nav aria-label="Meal week" class="flex flex-wrap items-center gap-2">
        <a
          href={resolve(`/meals?week=${data.previousWeek}`)}
          class={`${buttonClasses('ghost', 'sm')} border-stone-200/90 bg-stone-50/70`}
        >
          <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
          Previous week
        </a>
        <a href={resolve(`/meals?week=${data.currentWeek}`)} class={buttonClasses('soft', 'sm')}>
          This week
        </a>
        <a
          href={resolve(`/meals?week=${data.nextWeek}`)}
          class={`${buttonClasses('ghost', 'sm')} border-stone-200/90 bg-stone-50/70`}
        >
          Next week
          <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
        </a>
      </nav>
    </div>

    <form method="GET" class="flex flex-wrap items-end gap-2.5 border-t border-stone-200/80 pt-3.5 lg:border-t-0 lg:pt-0" aria-label="Jump to a meal date">
      <label class="min-w-44 flex-1 sm:flex-none">
        Jump to a date
        <input name="date" type="date" bind:value={selectedDate} required class={`mt-1 ${inputClasses()}`} />
      </label>
      <button class={buttonClasses('secondary', 'md')}>Show week</button>
    </form>
  </div>

  {#if form?.message && !form?.ingredientReview}
    <Notice tone={isWarningNotice ? 'warning' : 'status'} class="mt-5">{form.message}</Notice>
  {/if}
  {#if form?.ingredientReview}
    <IngredientReview review={form.ingredientReview} date={data.date} message={form.message} />
  {/if}

  {#if data.role === 'parent'}
    <div class="mt-5 space-y-3">
      <div id="add-meal">
        <Disclosure class={cardClasses('default', 'compact')} expanded={data.plan || !!newMeal}>
          <summary class="text-base font-bold text-stone-950 sm:text-lg">Add a meal</summary>
          <div class="mt-3 border-t border-stone-200/80 pt-1">
            <MealForm label="Add meal" viewDate={data.date} initial={newMeal ?? { date: data.date, submissionKey: data.submissionKey }} />
          </div>
        </Disclosure>
      </div>

      <Disclosure class={cardClasses('default', 'compact')} expanded={!!draft || !!form?.recipeLinkError}>
        <summary class="text-base font-bold text-stone-950 sm:text-lg">Add meal from recipe link</summary>
        <div class="mt-3 border-t border-stone-200/80 pt-3">
          {#if draft}
            <p class="text-sm text-stone-600">Review this private draft. Nothing is saved until you choose Save meal.</p>
            <RecipeCredit recipeUrl={draft.recipeUrl} />
            <RecipeDetails details={draft.recipeDetails ?? null} />
            <MealForm label="Save recipe meal" viewDate={data.date} initial={draft} preview />
            <a href={resolve(`/meals?date=${data.date}`)} class={`${buttonClasses('ghost', 'sm')} mt-3`}>Cancel draft</a>
          {:else}
            <form method="POST" action={`?/draft&date=${encodeURIComponent(data.date)}`} aria-label="Add meal from recipe link" class="grid gap-3.5">
              <input type="hidden" name="date" value={data.date} />
              <label class="block">
                Recipe link
                <input
                  name="recipeUrl"
                  type="url"
                  required
                  maxlength="2048"
                  defaultValue={form?.recipeLinkError?.recipeUrl ?? ''}
                  placeholder="https://emeals.com/recipes/..."
                  class={`mt-1.5 ${inputClasses()}`}
                />
              </label>
              <p class="text-xs leading-relaxed text-stone-600">
                Paste an HTTPS link from eMeals or another recipe site. Home Hub checks the link but does not open or import the page.
              </p>
              <div>
                <button class={buttonClasses('primary', 'md')}>Review draft</button>
              </div>
            </form>
          {/if}
        </div>
      </Disclosure>
    </div>
  {/if}

  <section aria-label="Planned meals" class="mt-7 space-y-3.5">
    {#each data.weekDays as day (day.date)}
      {#if day.meals.length}
        <section
          aria-label={`Meals for ${day.date}`}
          class={`${cardClasses('default', 'default')} ${day.isToday ? 'border-teal-300/90 ring-1 ring-teal-700/10' : ''}`.trim()}
        >
          <div class="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200/80 pb-3.5">
            <div class="flex flex-wrap items-center gap-2.5">
              <h2 aria-label={`Meals for ${day.date}`} class="text-lg font-bold tracking-tight text-stone-950 sm:text-xl">{day.label}</h2>
              {#if day.isToday}<Badge tone="primary">Today</Badge>{/if}
            </div>
            {#if data.role === 'parent'}
              <a
                href={resolve(`/meals?date=${day.date}&plan=1#add-meal`)}
                aria-label={`Add another meal for ${day.date}`}
                class={buttonClasses('ghost', 'sm')}
              >
                <Icon name="plus" class="h-3.5 w-3.5 shrink-0" />
                Add another meal
              </a>
            {/if}
          </div>

          <div class="mt-4 grid gap-4">
            {#each day.meals as meal (meal.id)}
              {@const attribution = recipeAttribution(meal.source, meal.recipeUrl)}
              <article class="rounded-xl border border-stone-200/90 bg-stone-50/45 p-4 sm:p-5">
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="text-lg font-bold tracking-tight text-stone-950">{meal.title}</h3>
                    <Badge tone={mealTypeTone(meal.mealType)}>{mealTypeLabels[meal.mealType]}</Badge>
                    {#if data.role === 'parent' && meal.shared}
                      <Badge tone="success">Shared on display</Badge>
                    {/if}
                  </div>
                  {#if meal.time || meal.servings}
                    <div class="flex flex-wrap items-center gap-3 text-xs font-medium text-stone-600">
                      {#if meal.time}
                        <p class="inline-flex items-center gap-1">
                          <Icon name="clock" class="h-3.5 w-3.5 shrink-0 text-stone-500" />
                          {meal.time}
                        </p>
                      {/if}
                      {#if meal.servings}
                        <p class="inline-flex items-center gap-1">
                          <Icon name="users" class="h-3.5 w-3.5 shrink-0 text-stone-500" />
                          Serves {meal.servings}
                        </p>
                      {/if}
                    </div>
                  {/if}
                </div>

                <RecipeCredit source={meal.source} recipeUrl={meal.recipeUrl} />
                <RecipeDetails details={meal.recipeDetails} />

                {#if meal.ingredients}
                  <div class="mt-3 rounded-xl border border-stone-200/75 bg-white/90 px-3.5 py-2.5">
                    {#if attribution?.verifiedSource}
                      <p class="mb-1 text-xs font-semibold tracking-wide text-stone-600 uppercase">Family-entered ingredients</p>
                    {/if}
                    <p class="whitespace-pre-line text-sm leading-relaxed text-stone-800">{meal.ingredients}</p>
                  </div>
                {/if}

                {#if meal.notes}
                  <p class="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-sm leading-relaxed text-amber-950">
                    {meal.notes}
                  </p>
                {/if}

                {#if data.role === 'parent'}
                  <div class="mt-4 border-t border-stone-200/80 pt-3.5">
                    <div class="flex flex-wrap items-center gap-2">
                      <form method="POST" action={`?/saveToRecipes&date=${encodeURIComponent(day.date)}`}>
                        <input type="hidden" name="id" value={meal.id} />
                        <button class={buttonClasses('soft', 'sm')}>
                          <Icon name="sparkles" class="h-3.5 w-3.5 shrink-0" />
                          Save to Recipe Box
                        </button>
                      </form>
                    </div>

                    <div class="mt-3 divide-y divide-stone-200/75 overflow-hidden rounded-xl border border-stone-200/85 bg-white">
                      {#if ingredientLines(meal.ingredients).length || meal.recipeDetails?.groups.length}
                        <Disclosure class="px-3.5 py-2.5" expanded={form?.ingredientError?.id === meal.id}>
                          <summary class="min-h-8 text-sm font-semibold text-teal-900">Add ingredients to groceries</summary>
                          <div class="pb-1">
                            <IngredientForm id={meal.id} title={meal.title} ingredients={meal.ingredients} groups={meal.recipeDetails?.groups ?? []} date={day.date} initial={form?.ingredientError?.id === meal.id ? form.ingredientError.selections : []} />
                          </div>
                        </Disclosure>
                      {/if}

                      <Disclosure class="px-3.5 py-2.5" expanded={form?.mealError?.id === meal.id}>
                        <summary class="min-h-8 text-sm font-semibold text-stone-800">Edit meal</summary>
                        <div class="pb-1">
                          <MealForm label={`Edit ${meal.title}`} viewDate={day.date} initial={form?.mealError?.id === meal.id ? form.mealError : meal} />
                        </div>
                      </Disclosure>

                      <Disclosure class="px-3.5 py-2.5" expanded={form?.moveError?.id === meal.id}>
                        <summary class="min-h-8 text-sm font-semibold text-stone-800">Move meal</summary>
                        <form method="POST" action={`?/move&date=${encodeURIComponent(day.date)}`} aria-label={`Move ${meal.title}`} class="mt-3 flex flex-wrap items-end gap-3 pb-1">
                          <input type="hidden" name="id" value={meal.id} />
                          <label class="min-w-44 flex-1 sm:flex-none">
                            New date
                            <input name="date" type="date" required defaultValue={form?.moveError?.id === meal.id ? form.moveError.date : meal.date} class={`mt-1.5 ${inputClasses()}`} />
                          </label>
                          <button class={buttonClasses('secondary', 'md')}>Move meal</button>
                        </form>
                      </Disclosure>

                      <Disclosure class="px-3.5 py-2.5" expanded={form?.removeError === meal.id}>
                        <summary class="min-h-8 text-sm font-semibold text-rose-800 hover:text-rose-900">Remove meal…</summary>
                        <div class="mt-2.5 space-y-3 pb-1">
                          <p class="text-sm text-stone-700">This permanently removes this meal, its ingredients and its private notes. There is no undo.</p>
                          <form method="POST" action={`?/remove&date=${encodeURIComponent(day.date)}`} aria-label={`Remove ${meal.title}`}>
                            <input type="hidden" name="id" value={meal.id} />
                            <input type="hidden" name="returnDate" value={data.date} />
                            <button class={buttonClasses('danger', 'sm')}>Remove this meal</button>
                          </form>
                        </div>
                      </Disclosure>
                    </div>
                  </div>
                {/if}
              </article>
            {/each}
          </div>
        </section>
      {:else}
        <section
          aria-label={`Meals for ${day.date}`}
          class={`${cardClasses(day.isToday ? 'subtle' : 'default', 'compact')} flex flex-wrap items-center justify-between gap-3`.trim()}
        >
          <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <div class="flex items-center gap-2">
              <h2 aria-label={`Meals for ${day.date}`} class="text-base font-bold text-stone-900 sm:text-lg">{day.label}</h2>
              {#if day.isToday}<Badge tone="primary">Today</Badge>{/if}
            </div>
            <p class="text-sm text-stone-500">No meals planned for this day yet.</p>
          </div>
          {#if data.role === 'parent'}
            <a
              href={resolve(`/meals?date=${day.date}&plan=1#add-meal`)}
              aria-label={`Plan a meal for ${day.date}`}
              class={buttonClasses('soft', 'sm')}
            >
              <Icon name="plus" class="h-3.5 w-3.5 shrink-0" />
              Plan a meal
            </a>
          {/if}
        </section>
      {/if}
    {/each}
  </section>
</main>
