<script lang="ts">
  import { resolve } from '$app/paths';
  import { familyIngredientKey, providerIngredientKey } from '../../../lib/grocery/handoff';
  import type { WeekIngredientReview as WeekReview } from '../../../lib/grocery/week';
  import WeekIngredientReview from './WeekIngredientReview.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, cardClasses, segmentedTabClasses } from '../../../lib/ui/styles';
  import type { PageData } from './$types';

  type Form = { message?: string; review?: WeekReview; confirmationKey?: string; selections?: string[]; weekStart?: string };
  let { data, form }: { data: PageData; form: Form | null } = $props();
  let selections = $derived([...(form?.selections ?? [])]);
  let weekStart = $derived(form?.weekStart ?? data.weekStart);
</script>

<svelte:head><title>Shop the week · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <PageHeader
    title="Shop the week"
    description="Choose ingredients from several planned dinners, then review every line before anything is added to the grocery list."
  >
    {#snippet subnav()}
      <SegmentedNav ariaLabel="Meals navigation">
        <a href={resolve('/meals')} class={segmentedTabClasses(false)}>Weekly plan</a>
        <a href={resolve('/meals/recipes')} class={segmentedTabClasses(false)}>Recipe Box</a>
        <a href={resolve('/meals/again')} class={segmentedTabClasses(false)}>Plan it again from a recent meal</a>
        <a href={resolve('/meals/shop')} aria-current="page" class={segmentedTabClasses(true)}>Shop the week</a>
      </SegmentedNav>
    {/snippet}
  </PageHeader>

  <div class={`${cardClasses('default', 'compact')} mt-6 flex flex-wrap items-center justify-between gap-3`}>
    <p class="text-base font-bold tracking-tight text-stone-950 sm:text-lg">{data.weekLabel}</p>
    <nav aria-label="Shopping week" class="flex flex-wrap items-center gap-2">
      <a
        href={resolve(`/meals/shop?week=${data.previousWeek}`)}
        class={`${buttonClasses('ghost', 'sm')} border-stone-200/90 bg-stone-50/70`}
      >
        <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
        Previous week
      </a>
      <a href={resolve(`/meals/shop?week=${data.currentWeek}`)} class={buttonClasses('soft', 'sm')}>
        This week
      </a>
      <a
        href={resolve(`/meals/shop?week=${data.nextWeek}`)}
        class={`${buttonClasses('ghost', 'sm')} border-stone-200/90 bg-stone-50/70`}
      >
        Next week
        <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
      </a>
    </nav>
  </div>

  {#if form?.review}
    <WeekIngredientReview review={form.review} weekStart={weekStart} confirmationKey={form.confirmationKey ?? data.confirmationKey} message={form.message} />
  {:else}
    {#if form?.message}
      <Notice tone="warning" class="mt-5">{form.message}</Notice>
    {/if}
    {#if !data.mealCount}
      <EmptyState
        icon="shopping-bag"
        title="No meals planned yet"
        description="No meals are planned for this week."
        class="mt-6"
      >
        {#snippet actions()}
          <a href={resolve(`/meals?week=${data.weekStart}`)} class={buttonClasses('soft', 'sm')}>
            Plan some dinners first.
          </a>
        {/snippet}
      </EmptyState>
    {:else if !data.hasIngredients}
      <EmptyState
        icon="shopping-bag"
        title="No ingredients saved yet"
        description="The planned meals do not have ingredient lines yet."
        class="mt-6"
      >
        {#snippet actions()}
          <a href={resolve(`/meals?week=${data.weekStart}`)} class={buttonClasses('soft', 'sm')}>
            Add ingredients in the planner.
          </a>
        {/snippet}
      </EmptyState>
    {:else}
      <form method="POST" action={`?/review&week=${encodeURIComponent(weekStart)}`} aria-label="Select ingredients for the week" class="mt-6 grid gap-4">
        <input type="hidden" name="week" value={weekStart} />
        {#each data.days as day (day.date)}
          {#if day.meals.length}
            <section aria-label={`Ingredients for ${day.date}`} class={cardClasses('default', 'default')}>
              <h2 class="text-lg font-bold tracking-tight text-stone-950 sm:text-xl">{day.label}</h2>
              <div class="mt-4 grid gap-4">
                {#each day.meals as meal (meal.id)}
                  <article class="rounded-xl border border-stone-200/90 bg-stone-50/50 p-4">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 class="text-base font-bold text-stone-950">{meal.title}</h3>
                      {#if meal.time}
                        <p class="inline-flex items-center gap-1 text-xs font-medium text-stone-600">
                          <Icon name="clock" class="h-3.5 w-3.5 shrink-0 text-stone-500" />
                          {meal.time}
                        </p>
                      {/if}
                    </div>
                    {#if meal.familyLines.length}
                      <fieldset class="mt-3 space-y-1.5">
                        <legend class="text-xs font-semibold tracking-wide text-stone-600 uppercase">Family-entered ingredients</legend>
                        <div class="grid gap-0.5 rounded-xl border border-stone-200/75 bg-white/90 p-1.5">
                          {#each meal.familyLines as line, index (`family:${index}`)}
                            <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm text-stone-800 transition-colors hover:bg-stone-50">
                              <input type="checkbox" name="ingredient" value={`${meal.id}:${familyIngredientKey(index)}`} bind:group={selections} class="h-5 w-5 shrink-0" />
                              {line}
                            </label>
                          {/each}
                        </div>
                      </fieldset>
                    {/if}
                    {#each meal.groups as group, groupIndex (groupIndex)}
                      <fieldset class="mt-3 space-y-1.5">
                        <legend class="text-xs font-semibold tracking-wide text-stone-600 uppercase">Recipe ingredients from eMeals · {group.name}</legend>
                        <div class="grid gap-0.5 rounded-xl border border-stone-200/75 bg-white/90 p-1.5">
                          {#each group.lines as line, lineIndex (`${groupIndex}:${lineIndex}`)}
                            <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm text-stone-800 transition-colors hover:bg-stone-50">
                              <input type="checkbox" name="ingredient" value={`${meal.id}:${providerIngredientKey(groupIndex, lineIndex)}`} bind:group={selections} class="h-5 w-5 shrink-0" />
                              {line}
                            </label>
                          {/each}
                        </div>
                      </fieldset>
                    {/each}
                    {#if !meal.familyLines.length && !meal.groups.length}
                      <p class="mt-2 text-sm text-stone-600">No ingredients saved for this meal.</p>
                    {/if}
                  </article>
                {/each}
              </div>
            </section>
          {/if}
        {/each}
        <div class="pt-1">
          <button class={buttonClasses('primary', 'lg')}>Review selected ingredients</button>
        </div>
      </form>
    {/if}
  {/if}
</main>
