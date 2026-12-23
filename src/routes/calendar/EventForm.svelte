<script lang="ts">
  import type { EventRecurrence } from '../../lib/calendar/recurrence';
  import { buttonClasses, inputClasses } from '../../lib/ui/styles';

  type Member = { id: string; name: string };
  type Initial = {
    id?: string;
    title?: string;
    date?: string;
    endDate?: string | null;
    spanEndDate?: string | null;
    startTime?: string | null;
    endTime?: string | null;
    allDay?: boolean;
    recurrence?: EventRecurrence;
    weekdays?: number[];
    participants?: string[];
    description?: string | null;
    location?: string | null;
    inbox?: string;
    shared?: boolean;
  };
  let { initial, members, button, action }: { initial: Initial; members: Member[]; button: string; action: string } = $props();
  let title = $derived(initial.title ?? '');
  let date = $derived(initial.date ?? '');
  let endDate = $derived(initial.endDate ?? '');
  let spanEndDate = $derived(initial.spanEndDate ?? '');
  let startTime = $derived(initial.startTime ?? '');
  let endTime = $derived(initial.endTime ?? '');
  let description = $derived(initial.description ?? '');
  let location = $derived(initial.location ?? '');
  let allDay = $derived(initial.allDay ?? false);
  let weekdays = $derived(initial.weekdays ?? []);
  let recurrence = $derived<EventRecurrence>(initial.recurrence ?? (initial.weekdays?.length ? 'weekly' : 'none'));
  let participants = $derived(initial.participants ?? []);
  let shared = $derived(initial.shared ?? false);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function handleRecurrenceChange() {
    if (recurrence === 'none' || recurrence === 'monthly' || recurrence === 'yearly') {
      weekdays = [];
    }
    if (recurrence === 'none') {
      endDate = '';
    } else {
      spanEndDate = '';
    }
  }
</script>

<form method="POST" {action} class="mt-4 space-y-4">
  {#if initial.id}<input type="hidden" name="id" value={initial.id} />{/if}
  {#if initial.inbox}<input type="hidden" name="inbox" value={initial.inbox} />{/if}

  <div class="grid gap-3.5 sm:grid-cols-2">
    <label class="block sm:col-span-2">
      <span class="block text-sm font-medium text-stone-800">Event title</span>
      <input name="title" required maxlength="120" defaultValue={title} class={`${inputClasses()} mt-1.5`} />
    </label>

    <label class={`block ${recurrence === 'none' ? '' : 'sm:col-span-2'}`}>
      <span class="block text-sm font-medium text-stone-800">Event date</span>
      <input type="date" name="date" required bind:value={date} class={`${inputClasses()} mt-1.5`} />
    </label>

    {#if recurrence === 'none'}
      <label class="block">
        <span class="block text-sm font-medium text-stone-800">End date (optional, multi-day)</span>
        <input type="date" name="spanEndDate" bind:value={spanEndDate} class={`${inputClasses()} mt-1.5`} />
      </label>
    {/if}

    <div class="sm:col-span-2">
      <label class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-200/90 bg-stone-50/75 px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300 has-[:checked]:border-teal-600/70 has-[:checked]:bg-teal-50/70 has-[:checked]:text-teal-950">
        <input type="checkbox" name="allDay" bind:checked={allDay} class="h-4 w-4 rounded" />
        All day
      </label>
    </div>

    <label class="block">
      <span class="block text-sm font-medium text-stone-800">Start time</span>
      <input type="time" name="startTime" bind:value={startTime} class={`${inputClasses()} mt-1.5`} />
    </label>

    <label class="block">
      <span class="block text-sm font-medium text-stone-800">End time</span>
      <input type="time" name="endTime" bind:value={endTime} class={`${inputClasses()} mt-1.5`} />
    </label>

    <label class="block sm:col-span-2">
      <span class="block text-sm font-medium text-stone-800">Location (optional)</span>
      <input name="location" maxlength="200" defaultValue={location} class={`${inputClasses()} mt-1.5`} />
    </label>

    <label class="block sm:col-span-2">
      <span class="block text-sm font-medium text-stone-800">Description (optional)</span>
      <textarea name="description" rows="3" maxlength="1000" bind:value={description} class={`${inputClasses()} mt-1.5 min-h-20 resize-y`}></textarea>
    </label>
  </div>

  <div class="space-y-3.5 rounded-xl border border-stone-200/80 bg-stone-50/60 p-3.5 sm:p-4">
    <div class="grid gap-3.5 sm:grid-cols-2">
      <label class={`block ${recurrence !== 'none' || weekdays.length > 0 ? '' : 'sm:col-span-2'}`}>
        <span class="block text-sm font-medium text-stone-800">Repeats</span>
        <select name="recurrence" bind:value={recurrence} onchange={handleRecurrenceChange} class={`${inputClasses()} mt-1.5`}>
          <option value="none">Does not repeat</option>
          <option value="weekly">Weekly</option>
          <option value="biweekly">Every two weeks</option>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>
      </label>

      {#if recurrence !== 'none' || weekdays.length > 0}
        <label class="block">
          <span class="block text-sm font-medium text-stone-800">Repeat until (optional)</span>
          <input type="date" name="endDate" bind:value={endDate} class={`${inputClasses()} mt-1.5`} />
        </label>
      {/if}
    </div>

    {#if recurrence !== 'monthly' && recurrence !== 'yearly'}
      <fieldset class="min-w-0">
        <legend class="text-sm font-medium text-stone-800">Repeat on (optional)</legend>
        <div class="mt-2 flex flex-wrap gap-2">
          {#each days as day, index (day)}
            <label class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-stone-300/90 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:border-stone-400 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-950">
              <input type="checkbox" name="weekday" value={index} bind:group={weekdays} class="h-4 w-4 rounded" />
              {day}
            </label>
          {/each}
        </div>
      </fieldset>
    {/if}
  </div>

  {#if members.length}
    <fieldset class="min-w-0">
      <legend class="text-sm font-medium text-stone-800">Participants (optional)</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        {#each members as member (member.id)}
          <label class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-stone-300/90 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:border-stone-400 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-950">
            <input type="checkbox" name="participant" value={member.id} bind:group={participants} class="h-4 w-4 rounded" />
            {member.name}
          </label>
        {/each}
      </div>
    </fieldset>
  {/if}

  <div class="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 pt-3.5">
    <input type="hidden" name="sharedField" value="1" />
    <label class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-stone-800">
      <input type="checkbox" name="shared" value="yes" defaultChecked={shared} class="h-4 w-4 rounded" />
      Share on family display
    </label>
    <button class={`${buttonClasses('primary', 'md')} w-full sm:w-auto`}>{button}</button>
  </div>
</form>
