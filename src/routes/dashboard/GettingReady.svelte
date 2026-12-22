<script lang="ts">
  import { resolve } from '$app/paths';
  import { viewHeading } from '../../lib/calendar/navigation';
  import Badge from '../../lib/ui/Badge.svelte';
  import Card from '../../lib/ui/Card.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import type { PageData } from './$types';

  let { preparations }: { preparations: PageData['preparations'] } = $props();
</script>

{#if preparations.lists.length}
  <Card ariaLabelledby="getting-ready-heading" class="mt-6">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2.5">
        <span class="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/80">
          <Icon name="list-checks" class="h-4 w-4" />
        </span>
        <h2 id="getting-ready-heading" class="text-lg font-bold text-stone-950">Getting ready</h2>
      </div>
      {#if preparations.more}
        <a
          class="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-teal-800 hover:bg-teal-50"
          href={resolve('/lists')}
        >
          See all Family lists
          <Icon name="chevron-right" class="h-3.5 w-3.5" />
        </a>
      {/if}
    </div>

    <ul class="mt-4 grid gap-3 sm:grid-cols-2">
      {#each preparations.lists as list (list.id)}
        {@const pct = list.progress && list.progress.total > 0 ? Math.round((list.progress.completed / list.progress.total) * 100) : 0}
        <li class="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-stone-50/70 p-4">
          <div>
            <div class="flex flex-wrap items-start justify-between gap-2">
              <h3 class="min-w-0 font-bold text-stone-950">
                <a
                  class="inline-flex min-h-9 items-center break-words text-teal-900 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-700 hover:decoration-teal-700"
                  href={resolve('/lists/[id]?items=todo', { id: list.id })}
                >{list.name}</a>
              </h3>
              {#if list.progress}
                <Badge tone={list.outstanding === 0 && list.progress.total > 0 ? 'success' : 'primary'}>
                  {list.progress.completed} of {list.progress.total} items ready
                </Badge>
              {/if}
            </div>

            <p class="mt-1 break-words text-xs font-medium text-stone-600">
              {#if list.eventTitle}
                <a class="font-semibold text-teal-800 hover:underline" href={resolve(`/calendar?date=${list.date}&view=day`)}>{list.eventTitle}</a>
                <span aria-hidden="true"> · </span>
              {/if}
              <time datetime={list.date}>{viewHeading(list.date, 'day')}</time>
            </p>

            {#if list.progress && list.progress.total > 0}
              <div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-200/80" aria-hidden="true">
                <div class="h-full rounded-full bg-teal-600 transition-all" style={`width: ${pct}%`}></div>
              </div>
            {/if}

            {#if list.outstanding}
              <p class="mt-2.5 text-xs font-semibold text-stone-700">
                {list.outstanding} {list.outstanding === 1 ? 'thing' : 'things'} still to do
              </p>
              <ul class="mt-1.5 space-y-1 text-sm text-stone-800">
                {#each list.items as item, index (index)}
                  <li class="flex items-start gap-2 break-words">
                    <span aria-hidden="true" class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600/70"></span>
                    <span class="min-w-0 break-words">{item}</span>
                  </li>
                {/each}
                {#if list.outstanding > list.items.length}
                  <li class="pl-3.5 text-xs font-medium text-stone-500">+{list.outstanding - list.items.length} more</li>
                {/if}
              </ul>
            {:else if list.progress?.total}
              <p class="mt-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                <Icon name="check" class="h-4 w-4" />
                Everything is ready!
              </p>
            {:else}
              <p class="mt-2 text-sm text-stone-600">No items yet.</p>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  </Card>
{/if}
