<script lang="ts">
  import type { EventRecurrence } from '../../lib/calendar/recurrence';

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
<form method="POST" {action} class="mt-4 grid gap-3">
  {#if initial.id}<input type="hidden" name="id" value={initial.id} />{/if}
  {#if initial.inbox}<input type="hidden" name="inbox" value={initial.inbox} />{/if}
  <label>Event title<input name="title" required maxlength="120" defaultValue={title} class="mt-1 block w-full rounded-lg border p-3" /></label>
  <label>Event date<input type="date" name="date" required bind:value={date} class="mt-1 block w-full rounded-lg border p-3" /></label>
  {#if recurrence === 'none'}
    <label>End date (optional, multi-day)<input type="date" name="spanEndDate" bind:value={spanEndDate} class="mt-1 block w-full rounded-lg border p-3" /></label>
  {/if}
  <label class="flex gap-2"><input type="checkbox" name="allDay" bind:checked={allDay} /> All day</label>
  <label>Start time<input type="time" name="startTime" bind:value={startTime} class="mt-1 block w-full rounded-lg border p-3" /></label>
  <label>End time<input type="time" name="endTime" bind:value={endTime} class="mt-1 block w-full rounded-lg border p-3" /></label>
  <label>Location (optional)<input name="location" maxlength="200" defaultValue={location} class="mt-1 block w-full rounded-lg border p-3" /></label>
  <label>Description (optional)<textarea name="description" maxlength="1000" bind:value={description} class="mt-1 block w-full rounded-lg border p-3"></textarea></label>
  <label>Repeats
    <select name="recurrence" bind:value={recurrence} onchange={handleRecurrenceChange} class="mt-1 block w-full rounded-lg border p-3">
      <option value="none">Does not repeat</option>
      <option value="weekly">Weekly</option>
      <option value="biweekly">Every two weeks</option>
      <option value="monthly">Monthly</option>
      <option value="yearly">Yearly</option>
    </select>
  </label>
  {#if recurrence !== 'monthly' && recurrence !== 'yearly'}
    <fieldset><legend>Repeat on (optional)</legend><div class="flex flex-wrap gap-3">{#each days as day, index (day)}<label class="flex items-center gap-2"><input type="checkbox" name="weekday" value={index} bind:group={weekdays} />{day}</label>{/each}</div></fieldset>
  {/if}
  {#if recurrence !== 'none' || weekdays.length > 0}
    <label>Repeat until (optional)<input type="date" name="endDate" bind:value={endDate} class="mt-1 block w-full rounded-lg border p-3" /></label>
  {/if}
  <fieldset><legend>Participants (optional)</legend><div class="flex flex-wrap gap-3">{#each members as member (member.id)}<label class="flex items-center gap-2"><input type="checkbox" name="participant" value={member.id} bind:group={participants} />{member.name}</label>{/each}</div></fieldset>
  <input type="hidden" name="sharedField" value="1" />
  <label class="flex items-center gap-3"><input type="checkbox" name="shared" value="yes" defaultChecked={shared} class="h-5 w-5" />Share on family display</label>
  <button class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">{button}</button>
</form>
