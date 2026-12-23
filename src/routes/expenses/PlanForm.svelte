<script lang="ts">
  import { formatMediumDate } from '../../lib/dates/format';
  import Icon from '../../lib/ui/Icon.svelte';
  import { buttonClasses, inputClasses } from '../../lib/ui/styles';

  let {
    action,
    label,
    initial,
    id = '',
    fixedCadence = false,
    fixedDate = false
  }: {
    action: string;
    label: string;
    id?: string;
    fixedCadence?: boolean;
    fixedDate?: boolean;
    initial: {
      title?: string;
      amount?: string;
      dueDate: string;
      cadence?: string;
      payee?: string | null;
      category?: string | null;
      notes?: string | null;
    };
  } = $props();

  let notes = $derived(initial.notes ?? '');
  const field = `mt-1.5 ${inputClasses()}`;
</script>

<form
  method="POST"
  {action}
  aria-label={label}
  class="mt-3 grid grid-cols-1 gap-x-4 gap-y-3.5 rounded-xl bg-stone-50/80 p-4 sm:grid-cols-2"
>
  <input type="hidden" name="id" value={id} />
  <label class="block">
    Title
    <input
      name="title"
      required
      maxlength="120"
      defaultValue={initial.title ?? ''}
      placeholder="e.g. Electric bill"
      class={field}
    />
  </label>
  <label class="block">
    Planned amount ($)
    <input
      name="amount"
      inputmode="decimal"
      required
      maxlength="12"
      defaultValue={initial.amount ?? ''}
      placeholder="0.00"
      class={`${field} tabular-nums`}
    />
  </label>
  {#if fixedDate}
    <input type="hidden" name="dueDate" value={initial.dueDate} />
    <div class="flex items-center gap-2 self-end rounded-xl bg-stone-100/90 px-3.5 py-2.5 text-sm text-stone-700 sm:min-h-11">
      <Icon name="calendar" class="h-4 w-4 shrink-0 text-stone-500" />
      <p>Scheduled from <time datetime={initial.dueDate} class="font-medium text-stone-900">{formatMediumDate(initial.dueDate)}</time></p>
    </div>
  {:else}
    <label class="block">
      Due date
      <input name="dueDate" type="date" required defaultValue={initial.dueDate} class={field} />
    </label>
  {/if}
  {#if fixedCadence}
    <input type="hidden" name="cadence" value={initial.cadence} />
  {:else}
    <label class="block">
      Frequency
      <select name="cadence" class={field}>
        <option value="once" selected={(initial.cadence ?? 'once') === 'once'}>One-off</option>
        <option value="weekly" selected={initial.cadence === 'weekly'}>Weekly</option>
        <option value="biweekly" selected={initial.cadence === 'biweekly'}>Every two weeks</option>
        <option value="monthly" selected={initial.cadence === 'monthly'}>Monthly</option>
        <option value="yearly" selected={initial.cadence === 'yearly'}>Yearly</option>
      </select>
    </label>
  {/if}
  <label class="block">
    Payee
    <input
      name="payee"
      maxlength="120"
      defaultValue={initial.payee ?? ''}
      placeholder="e.g. Power Co"
      class={field}
    />
  </label>
  <label class="block">
    Category
    <input
      name="category"
      maxlength="120"
      defaultValue={initial.category ?? ''}
      placeholder="e.g. Utilities"
      class={field}
    />
  </label>
  <label class="block sm:col-span-2">
    Notes
    <textarea
      name="notes"
      maxlength="1000"
      rows="2"
      bind:value={notes}
      placeholder="Optional billing details or reminders"
      class={field}
    ></textarea>
  </label>
  <div class="flex flex-wrap items-center gap-3 pt-1 sm:col-span-2">
    <button class={buttonClasses('primary', 'md')}>Save expense</button>
  </div>
</form>
