<script lang="ts">
  import Disclosure from '../../calendar/Disclosure.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import { inputClasses } from '../../../lib/ui/styles';
  import { formatMediumDate } from '../../../lib/dates/format';
  import { WARNING_LABELS, type DuplicateMatch, type ImportReviewItem } from '../../../lib/calendar/ics';

  type Member = { id: string; name: string };
  let { item, index, members }: { item: ImportReviewItem; index: number; members: Member[] } = $props();

  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let description = $derived(item.description);
  let hasDetails = $derived(Boolean(
    item.location
    || item.description
    || item.weekdays.length
    || item.endDate
    || item.participants.length
    || item.warnings.includes('unsupported_rrule')
  ));

  function existingDescription(match: DuplicateMatch): string {
    const time = match.allDay ? 'All day' : `${match.startTime ?? ''}–${match.endTime ?? ''}`;
    return `${match.title} (${formatMediumDate(match.date)}, ${time})`;
  }
</script>

<fieldset class="min-w-0 rounded-2xl border border-stone-200/90 bg-stone-50/45 p-4 sm:p-5" data-key={item.key}>
  <legend class="px-1.5 text-sm font-bold text-stone-950 sm:text-base">Event {index + 1}: {item.originalSummary}</legend>
  <input type="hidden" name={`key-${index}`} value={item.key} />
  <input type="hidden" name={`uid-${index}`} value={item.sourceUid ?? ''} />
  <input type="hidden" name={`summary-${index}`} value={item.originalSummary} />
  {#each item.warnings as warning (warning)}
    <input type="hidden" name={`warning-${index}`} value={warning} />
  {/each}

  {#if item.existing || item.duplicateOfBatch || item.warnings.length}
    <div class="mt-2 space-y-2">
      {#if item.existing}
        <p class="flex items-start gap-2 rounded-xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2.5 text-sm text-amber-950">
          <Icon name="alert-circle" class="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{item.existing.kind === 'uid' ? 'Already imported:' : 'Matches an existing event:'} {existingDescription(item.existing)}. Skipped by default so existing events are never overwritten.</span>
        </p>
      {/if}
      {#if item.duplicateOfBatch}
        <p class="flex items-start gap-2 rounded-xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2.5 text-sm text-amber-950">
          <Icon name="alert-circle" class="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>Matches an earlier event in this import. Skipped by default.</span>
        </p>
      {/if}
      {#each item.warnings as warning (warning)}
        <p class="flex items-start gap-2 rounded-xl border border-amber-200/90 bg-amber-50/90 px-3.5 py-2.5 text-sm text-amber-950">
          <Icon name="info" class="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <span>{WARNING_LABELS[warning]}</span>
        </p>
      {/each}
    </div>
  {/if}

  <div class="mt-3.5 grid gap-3.5 sm:grid-cols-2">
    <label class="block sm:col-span-2">
      <span class="block text-sm font-medium text-stone-800">Event title</span>
      <input name={`title-${index}`} defaultValue={item.title} maxlength="120" class={`${inputClasses()} mt-1.5`} />
    </label>
    <label class="block">
      <span class="block text-sm font-medium text-stone-800">Event date</span>
      <input type="date" name={`date-${index}`} defaultValue={item.date} class={`${inputClasses()} mt-1.5`} />
    </label>
    <div class="flex items-end">
      <label class="inline-flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl border border-stone-200/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-300 has-[:checked]:border-teal-600/70 has-[:checked]:bg-teal-50/70 has-[:checked]:text-teal-950">
        <input type="checkbox" name={`allDay-${index}`} value="on" defaultChecked={item.allDay} class="h-4 w-4 rounded" />
        All day
      </label>
    </div>
    <label class="block">
      <span class="block text-sm font-medium text-stone-800">Start time</span>
      <input type="time" name={`startTime-${index}`} defaultValue={item.startTime} class={`${inputClasses()} mt-1.5`} />
    </label>
    <label class="block">
      <span class="block text-sm font-medium text-stone-800">End time</span>
      <input type="time" name={`endTime-${index}`} defaultValue={item.endTime} class={`${inputClasses()} mt-1.5`} />
    </label>
  </div>

  <Disclosure class="mt-4 rounded-xl border border-stone-200/90 bg-white px-3.5 py-3" expanded={hasDetails}>
    <summary class="text-sm font-semibold text-stone-800">Details, repeat schedule, and participants</summary>
    <div class="mt-3.5 space-y-3.5">
      <label class="block">
        <span class="block text-sm font-medium text-stone-800">Location (optional)</span>
        <input name={`location-${index}`} defaultValue={item.location} maxlength="200" class={`${inputClasses()} mt-1.5`} />
      </label>
      <label class="block">
        <span class="block text-sm font-medium text-stone-800">Description (optional)</span>
        <textarea name={`description-${index}`} rows="3" maxlength="1000" bind:value={description} class={`${inputClasses()} mt-1.5 min-h-20 resize-y`}></textarea>
      </label>
      <fieldset class="min-w-0">
        <legend class="text-sm font-medium text-stone-800">Repeat on (optional)</legend>
        <div class="mt-2 flex flex-wrap gap-2">
          {#each days as day, dayIndex (day)}
            <label class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-stone-300/90 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:border-stone-400 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-950">
              <input type="checkbox" name={`weekday-${index}`} value={dayIndex} defaultChecked={item.weekdays.includes(dayIndex)} class="h-4 w-4 rounded" />
              {day}
            </label>
          {/each}
        </div>
      </fieldset>
      <label class="block">
        <span class="block text-sm font-medium text-stone-800">Repeat until (optional)</span>
        <input type="date" name={`endDate-${index}`} defaultValue={item.endDate} class={`${inputClasses()} mt-1.5`} />
      </label>
      {#if members.length}
        <fieldset class="min-w-0">
          <legend class="text-sm font-medium text-stone-800">Participants (optional)</legend>
          <div class="mt-2 flex flex-wrap gap-2">
            {#each members as member (member.id)}
              <label class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-stone-300/90 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:border-stone-400 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-950">
                <input type="checkbox" name={`participant-${index}`} value={member.id} defaultChecked={item.participants.includes(member.id)} class="h-4 w-4 rounded" />
                {member.name}
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}
    </div>
  </Disclosure>

  <fieldset class="mt-4 min-w-0 border-t border-stone-200/80 pt-3.5">
    <legend class="text-sm font-semibold text-stone-800">Decision</legend>
    <div class="mt-2 flex flex-wrap gap-2.5">
      {#if item.existing || item.duplicateOfBatch}
        <label class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-300/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-950">
          <input type="radio" name={`action-${index}`} value="keep_duplicate" defaultChecked={item.action === 'keep_duplicate'} class="h-4 w-4" />
          Import as separate event
        </label>
        <label class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-300/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 has-[:checked]:border-stone-500 has-[:checked]:bg-stone-100 has-[:checked]:text-stone-950">
          <input type="radio" name={`action-${index}`} value="skip" defaultChecked={item.action !== 'keep_duplicate'} class="h-4 w-4" />
          Skip this event
        </label>
      {:else}
        <label class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-300/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 has-[:checked]:border-teal-600 has-[:checked]:bg-teal-50 has-[:checked]:text-teal-950">
          <input type="radio" name={`action-${index}`} value="import" defaultChecked={item.action === 'import' || item.action === 'keep_duplicate'} class="h-4 w-4" />
          Import this event
        </label>
        <label class="inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-stone-300/90 bg-white px-3.5 py-2 text-sm font-medium text-stone-800 transition-colors hover:border-stone-400 has-[:checked]:border-stone-500 has-[:checked]:bg-stone-100 has-[:checked]:text-stone-950">
          <input type="radio" name={`action-${index}`} value="skip" defaultChecked={item.action === 'skip'} class="h-4 w-4" />
          Skip this event
        </label>
      {/if}
    </div>
  </fieldset>
</fieldset>
