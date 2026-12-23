<script lang="ts">
  import { ingredientLines } from '../../lib/grocery/domain';
  import { familyIngredientKey, providerIngredientKey } from '../../lib/grocery/handoff';
  import type { RecipeIngredientGroup } from '../../lib/meals/recipe-details';
  import { buttonClasses } from '../../lib/ui/styles';
  let { id, title, ingredients, groups = [], date, initial }: { id: string; title: string; ingredients: string; groups?: RecipeIngredientGroup[]; date: string; initial: string[] } = $props();
  let selections = $derived([...initial]);
  let familyLines = $derived(ingredientLines(ingredients));
</script>

<form method="POST" action={`?/ingredients&date=${encodeURIComponent(date)}`} aria-label={`Add ingredients for ${title}`} class="mt-3 grid gap-4">
  <input type="hidden" name="id" value={id} />
  {#if groups.length}
    <fieldset class="space-y-3">
      <legend class="text-xs font-semibold tracking-wide text-stone-600 uppercase">Recipe ingredients from eMeals</legend>
      {#each groups as group, groupIndex (groupIndex)}
        <div class="rounded-xl border border-stone-200/80 bg-stone-50/60 p-3">
          <h4 class="text-sm font-semibold text-stone-900">{group.name}</h4>
          <div class="mt-1.5 grid gap-0.5">
            {#each group.lines as ingredient, lineIndex (`${groupIndex}:${lineIndex}:${ingredient}`)}
              <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm text-stone-800 transition-colors hover:bg-white">
                <input type="checkbox" name="ingredient" value={providerIngredientKey(groupIndex, lineIndex)} bind:group={selections} class="h-5 w-5 shrink-0" />
                {ingredient}
              </label>
            {/each}
          </div>
        </div>
      {/each}
    </fieldset>
  {/if}
  {#if familyLines.length}
    <fieldset class="space-y-2">
      <legend class="text-xs font-semibold tracking-wide text-stone-600 uppercase">Family-entered ingredients</legend>
      <div class="rounded-xl border border-stone-200/80 bg-stone-50/60 p-2">
        {#each familyLines as ingredient, i (`${i}:${ingredient}`)}
          <label class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm text-stone-800 transition-colors hover:bg-white">
            <input type="checkbox" name="ingredient" value={familyIngredientKey(i)} bind:group={selections} class="h-5 w-5 shrink-0" />
            {ingredient}
          </label>
        {/each}
      </div>
    </fieldset>
  {/if}
  <div>
    <button class={buttonClasses('primary', 'md')}>Review selected ingredients</button>
  </div>
</form>
