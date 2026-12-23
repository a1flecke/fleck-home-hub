<script lang="ts">
  import Icon from '../../../lib/ui/Icon.svelte';
  import { badgeClasses, buttonClasses } from '../../../lib/ui/styles';
  import Disclosure from '../../calendar/Disclosure.svelte';

  let { item, editable, archived, assignees, action, draft }: {
    item: {
      id: string;
      name: string;
      completed: boolean;
      completedByName: string | null;
      completedAt: string | null;
      completedAtLabel: string | null;
      version: number;
      assignedTo: string | null;
      assigneeName: string | null;
      assigneeActive: boolean;
      canComplete: boolean;
    };
    editable: boolean;
    archived: boolean;
    assignees: { id: string; name: string }[];
    action: (name: string) => string;
    draft?: { name: string; version: number; assignedTo?: string | null };
  } = $props();
  let selected = $derived(draft?.assignedTo === undefined ? item.assignedTo : draft.assignedTo);
  let unavailable = $derived(selected !== null && !assignees.some(person => person.id === selected));
</script>

<article aria-label={item.name} class="border-b border-stone-200/80 py-3 last:border-0">
  <div class="flex items-start justify-between gap-3">
    <div class="flex min-w-0 flex-1 items-start gap-3">
      {#if !archived && item.canComplete}
        <form method="POST" action={action('completion')} class="shrink-0">
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="version" value={item.version} />
          <button
            name="completed"
            value={item.completed ? 'no' : 'yes'}
            aria-label={item.completed ? 'Mark not ready' : 'Mark ready'}
            title={item.completed ? 'Mark not ready' : 'Mark ready'}
            class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            {#if item.completed}
              <span class="flex h-6 w-6 items-center justify-center rounded-full bg-teal-700 text-white shadow-2xs">
                <Icon name="check" class="h-3.5 w-3.5" strokeWidth={2.5} />
              </span>
            {:else}
              <span class="flex h-6 w-6 items-center justify-center rounded-full border-2 border-stone-300 bg-white text-transparent transition-colors hover:border-teal-600 hover:text-teal-600/40">
                <Icon name="check" class="h-3.5 w-3.5" strokeWidth={2.3} />
              </span>
            {/if}
          </button>
        </form>
      {/if}

      <div class="min-w-0 flex-1 pt-1">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
          <h3 class={item.completed ? 'break-words text-[15px] font-medium text-stone-400 line-through' : 'break-words text-[15px] font-semibold text-stone-950'}>
            {item.name}
          </h3>
          <p class={badgeClasses(item.assigneeName ? (item.assigneeActive ? 'primary' : 'warning') : 'neutral')}>{item.assigneeName ? `Assigned to ${item.assigneeName}${item.assigneeActive ? '' : ' (inactive)'}` : 'Unassigned'}</p>
        </div>

        {#if item.completed && item.completedAt && item.completedAtLabel}
          <p class="mt-1 text-xs text-stone-500">
            {item.completedByName ?? 'Family member'} · <time datetime={item.completedAt}>{item.completedAtLabel}</time>
          </p>
        {/if}
      </div>
    </div>
  </div>

  {#if editable && !archived}
    <Disclosure class={!archived && item.canComplete ? 'mt-1 pl-12' : 'mt-1'} expanded={!!draft}>
      <summary class="w-fit rounded-lg px-2 py-0.5 text-xs font-semibold text-stone-500 hover:bg-stone-100 hover:text-teal-900">
        Edit item
      </summary>
      <div class="mt-2 rounded-xl border border-stone-200/90 bg-stone-50/90 p-3">
        <form method="POST" action={action('editItem')} aria-label={'Edit ' + item.name} class="grid gap-3">
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="version" value={draft?.version ?? item.version} />
          <div class="grid gap-3 sm:grid-cols-2">
            <label>
              Item name
              <input
                name="name"
                required
                maxlength="120"
                defaultValue={draft?.name ?? item.name}
                data-recovery-focus={draft ? '' : undefined}
                class="mt-1 block w-full rounded-xl border border-stone-300 bg-white px-3 py-2"
              />
            </label>
            <label>
              Assigned to
              <select name="assignedTo" class="mt-1 block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 py-2">
                <option value="" selected={selected === null}>Unassigned</option>
                {#if unavailable}
                  <option value={selected} selected>
                    {selected === item.assignedTo ? `${item.assigneeName} (inactive)` : 'Unavailable member'}
                  </option>
                {/if}
                {#each assignees as person (person.id)}
                  <option value={person.id} selected={person.id === selected}>{person.name}</option>
                {/each}
              </select>
            </label>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button class={buttonClasses('primary', 'sm')}>Save item</button>
          </div>
        </form>
        {#if !item.completed}
          <form method="POST" action={action('remove')} class="mt-2 border-t border-stone-200/80 pt-2">
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="version" value={item.version} />
            <button class={buttonClasses('danger', 'sm')}>Remove item</button>
          </form>
        {/if}
      </div>
    </Disclosure>
  {/if}
</article>
