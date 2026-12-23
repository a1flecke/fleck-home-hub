<script lang="ts">
  import type { RecipeDetails } from './recipe-details';
  let { details }: { details?: RecipeDetails | null } = $props();
</script>

{#if details}
  <section
    aria-label="Recipe details from eMeals"
    class="mt-3 rounded-xl border border-stone-200/80 bg-stone-50/80 px-4 py-3 text-sm text-stone-800"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h4 class="text-xs font-semibold tracking-wide text-stone-600 uppercase">Recipe details from eMeals</h4>
      {#if details.yield || details.totalTime}
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-stone-700">
          {#if details.yield}<p>Recipe yield: {details.yield}</p>{/if}
          {#if details.totalTime}<p>Total time: {details.totalTime}</p>{/if}
        </div>
      {/if}
    </div>
    {#if details.groups.length}
      <details class="hub-disclosure mt-2.5 border-t border-stone-200/80 pt-2.5">
        <summary class="text-sm font-semibold text-teal-900">Recipe ingredients from eMeals</summary>
        <div class="mt-2.5 space-y-3">
          {#each details.groups as group, index (index)}
            <div>
              <h5 class="text-xs font-semibold tracking-wide text-stone-700 uppercase">{group.name}</h5>
              <ul class="mt-1 list-disc space-y-0.5 pl-5 text-sm leading-relaxed text-stone-800 marker:text-teal-700">
                {#each group.lines as line, lineIndex (`${index}:${lineIndex}`)}<li>{line}</li>{/each}
              </ul>
            </div>
          {/each}
        </div>
      </details>
    {/if}
  </section>
{/if}
