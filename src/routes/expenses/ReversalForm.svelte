<script lang="ts">
  import { buttonClasses, inputClasses } from '../../lib/ui/styles';

  let { action, id, initial }: { action: string; id: string; initial: string } = $props();
  let reason = $derived(initial);
</script>

<form
  method="POST"
  {action}
  aria-label="Reverse recorded payment"
  class="mt-3 grid grid-cols-1 gap-3 rounded-xl bg-rose-50/55 p-4"
>
  <input type="hidden" name="id" value={id} />
  <label class="block">
    Reason
    <textarea
      name="reason"
      required
      maxlength="1000"
      rows="2"
      bind:value={reason}
      placeholder="Explain why this payment is being reversed"
      class={`mt-1.5 ${inputClasses()}`}
    ></textarea>
  </label>
  <div class="pt-0.5">
    <button class={buttonClasses('danger', 'md')}>Confirm reversal</button>
  </div>
</form>
