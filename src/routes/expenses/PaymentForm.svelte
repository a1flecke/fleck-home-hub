<script lang="ts">
  import { buttonClasses, inputClasses } from '../../lib/ui/styles';

  let {
    action,
    id,
    date,
    initial
  }: {
    action: string;
    id: string;
    date: string;
    initial: { paidDate: string; amount: string; note?: string; requestId: string };
  } = $props();

  let note = $derived(initial.note ?? '');
  const field = `mt-1.5 ${inputClasses()}`;
</script>

<form
  method="POST"
  {action}
  aria-label="Record payment"
  class="mt-3 grid grid-cols-1 gap-x-4 gap-y-3.5 rounded-xl bg-stone-50/80 p-4 sm:grid-cols-2"
>
  <input type="hidden" name="id" value={id} />
  <input type="hidden" name="scheduledDate" value={date} />
  <input type="hidden" name="requestId" value={initial.requestId} />
  <label class="block">
    Actual payment date
    <input name="paidDate" type="date" required defaultValue={initial.paidDate} class={field} />
  </label>
  <label class="block">
    Actual paid amount ($)
    <input
      name="amount"
      inputmode="decimal"
      required
      maxlength="12"
      defaultValue={initial.amount}
      placeholder="0.00"
      class={`${field} tabular-nums`}
    />
  </label>
  <label class="block sm:col-span-2">
    Payment note
    <textarea
      name="note"
      maxlength="1000"
      rows="2"
      bind:value={note}
      placeholder="Confirmation number or receipt note"
      class={field}
    ></textarea>
  </label>
  <div class="flex flex-wrap items-center gap-3 pt-1 sm:col-span-2">
    <button class={buttonClasses('primary', 'md')}>Save payment</button>
  </div>
</form>
