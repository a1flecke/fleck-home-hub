<script lang="ts">
  import { mealTypeLabels, mealTypes, type MealType } from '../../lib/meals/meal-types';
  import type { RecipeDetails } from '../../lib/meals/recipe-details';
  import { recipeAttribution } from '../../lib/meals/recipe-link';
  import { buttonClasses, inputClasses } from '../../lib/ui/styles';
  type Fields = { id?: string; title?: string; date: string; mealType?: MealType | string; time?: string | null; servings?: number | string | null; ingredients?: string; notes?: string | null; source?: string | null; recipeUrl?: string | null; recipeDetails?: RecipeDetails | null; suggestedTitle?: string; shared?: boolean; submissionKey?: string; mode?: string };
  let { initial, label, viewDate, action, preview = false }: { initial: Fields; label: string; viewDate: string; action?: string; preview?: boolean } = $props();
  let title = $derived(initial.title ?? ''), date = $derived(initial.date), mealType = $derived(initial.mealType ?? 'dinner'), time = $derived(initial.time ?? ''), servings = $derived(initial.servings ? Number(initial.servings) : undefined), ingredients = $derived(initial.ingredients ?? ''), notes = $derived(initial.notes ?? ''), source = $derived(initial.source ?? ''), recipeUrl = $derived(initial.recipeUrl ?? ''), shared = $derived(initial.shared ?? false);
  let canPreview = $derived(preview && !!recipeAttribution(null, initial.recipeUrl)?.verifiedSource);
  let detailsJson = $derived(initial.recipeDetails ? JSON.stringify(initial.recipeDetails) : '');
</script>

<form method="POST" action={action ?? `?/save&date=${encodeURIComponent(viewDate)}`} aria-label={label} class="mt-4 grid gap-4">
  {#if initial.id}<input type="hidden" name="id" value={initial.id} />{/if}
  {#if !initial.id && initial.submissionKey}<input type="hidden" name="submissionKey" value={initial.submissionKey} />{/if}
  {#if initial.mode}<input type="hidden" name="mode" value={initial.mode} />{/if}
  {#if initial.suggestedTitle}<input type="hidden" name="suggestedTitle" value={initial.suggestedTitle} />{/if}
  {#if detailsJson}<input type="hidden" name="recipeDetails" value={detailsJson} />{/if}

  <label class="block">
    Meal name
    <input name="title" defaultValue={title} required maxlength="120" class={`mt-1.5 ${inputClasses()}`} />
  </label>

  <div class="grid gap-3.5 sm:grid-cols-2">
    <label class="block">
      Date
      <input name="date" type="date" bind:value={date} required class={`mt-1.5 ${inputClasses()}`} />
    </label>
    <label class="block">
      Meal type
      <select name="mealType" class={`mt-1.5 ${inputClasses()}`}>
        {#each mealTypes as type (type)}
          <option value={type} selected={mealType === type}>{mealTypeLabels[type]}</option>
        {/each}
      </select>
    </label>
  </div>

  <div class="grid gap-3.5 sm:grid-cols-2">
    <label class="block">
      Serving time (optional)
      <input name="time" type="time" bind:value={time} class={`mt-1.5 ${inputClasses()}`} />
    </label>
    <label class="block">
      Servings (optional)
      <input name="servings" type="number" min="1" max="100" defaultValue={servings ?? ''} class={`mt-1.5 ${inputClasses()}`} />
    </label>
  </div>

  <div class="space-y-1.5">
    <label class="block">
      Ingredients <span class="font-normal text-stone-500">(family-entered, one per line, with quantities)</span>
      <textarea name="ingredients" maxlength="5000" bind:value={ingredients} rows="4" class={`mt-1.5 ${inputClasses()}`}></textarea>
    </label>
    <p class="text-xs leading-relaxed text-stone-600">Family-entered ingredients stay separate. Recipe details are read from eMeals only when you choose Preview recipe details.</p>
  </div>

  <label class="block">
    Private notes (optional)
    <textarea name="notes" maxlength="1000" bind:value={notes} rows="2" class={`mt-1.5 ${inputClasses()}`}></textarea>
  </label>

  <div class="grid gap-3.5 sm:grid-cols-2">
    <label class="block">
      Recipe source (optional)
      <input name="source" maxlength="120" defaultValue={source} class={`mt-1.5 ${inputClasses()}`} />
    </label>
    <label class="block">
      Recipe link (optional)
      <input name="recipeUrl" type="url" defaultValue={recipeUrl} maxlength="2048" class={`mt-1.5 ${inputClasses()}`} />
    </label>
  </div>

  <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-100/70">
    <input name="shared" type="checkbox" bind:checked={shared} class="h-5 w-5 rounded" />
    Share on family display
  </label>

  <div class="flex flex-wrap items-center gap-2.5 pt-1">
    {#if canPreview}
      <button name="intent" value="preview" formnovalidate class={buttonClasses('secondary', 'md')}>
        {initial.recipeDetails ? 'Refresh recipe details' : 'Preview recipe details'}
      </button>
    {/if}
    <button name="intent" value="save" class={buttonClasses('primary', 'md')}>Save meal</button>
  </div>
</form>
