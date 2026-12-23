<script lang="ts">
  import { resolve } from '$app/paths';
  import MealForm from '../MealForm.svelte';
  import RecipeCredit from '../../../lib/meals/RecipeCredit.svelte';
  import RecipeDetails from '../../../lib/meals/RecipeDetails.svelte';
  import type { RecipeDetails as RecipeDetailsType } from '../../../lib/meals/recipe-details';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../../lib/ui/styles';

  type RecipeDraft = { recipeUrl: string; title: string; date: string; time?: string; servings?: string; ingredients?: string; notes?: string; source?: string; recipeDetails?: RecipeDetailsType | null; suggestedTitle?: string; shared?: boolean; submissionKey: string; mode: string };
  type Form = { message?: string; recipeDraft?: RecipeDraft; sharedText?: string; sharedTitle?: string };
  let { form }: { form: Form | null } = $props();
  let draft = $derived(form?.recipeDraft);
  let sharedLink = $derived(form?.sharedText && !/\s/.test(form.sharedText) ? form.sharedText : '');
</script>

<svelte:head><title>Add meal from recipe link · Fleck Home Hub</title></svelte:head>

<main class="hub-page max-w-2xl">
  <div class="mb-4">
    <a href={resolve('/meals')} class={buttonClasses('ghost', 'sm')}>
      <Icon name="arrow-left" class="h-4 w-4 shrink-0" />
      Back to meals
    </a>
  </div>

  <PageHeader
    title="Add meal from recipe link"
    description={draft
      ? 'Check your private meal draft before saving it to the weekly planner.'
      : 'Paste an HTTPS recipe link to prepare a private meal draft without scraping the page.'}
  />

  {#if form?.message}
    <Notice tone="warning" class="mt-5">{form.message}</Notice>
  {/if}

  {#if draft}
    <section class={`${cardClasses('default', 'default')} mt-6`}>
      <p class="text-sm text-stone-600">Review this private draft. Nothing is saved until you choose Save meal.</p>
      <RecipeCredit recipeUrl={draft.recipeUrl} />
      <RecipeDetails details={draft.recipeDetails ?? null} />
      <MealForm label="Save recipe meal" viewDate={draft.date} initial={draft} action={`/meals?/save&date=${encodeURIComponent(draft.date)}`} preview />
      <div class="mt-3">
        <a href={resolve('/meals')} class={buttonClasses('ghost', 'sm')}>Cancel draft</a>
      </div>
    </section>
  {:else}
    <section class={`${cardClasses('default', 'default')} mt-6`}>
      <form method="POST" action={resolve('/meals/share')} aria-label="Add meal from a shared recipe link" class="grid gap-4">
        <label class="block">
          Recipe link
          <input
            name="url"
            type="url"
            required
            maxlength="2048"
            defaultValue={sharedLink}
            placeholder="https://emeals.com/recipes/..."
            class={`mt-1.5 ${inputClasses()}`}
          />
        </label>
        <p class="text-xs leading-relaxed text-stone-600">
          Paste an HTTPS link from eMeals or another recipe site. Home Hub checks the link but does not open or import the page. On browsers that support it, use Share → Home Hub instead of copying.
        </p>
        <div>
          <button class={buttonClasses('primary', 'md')}>Review draft</button>
        </div>
      </form>
    </section>
  {/if}
</main>
