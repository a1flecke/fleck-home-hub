<script lang="ts">
  import { buttonClasses, inputClasses } from '../../lib/ui/styles';

  type Item = { id?: string; title?: string; description?: string | null; ownerId?: string | null };
  let { item, members, button, action }: { item: Item; members: { id: string; name: string }[]; button: string; action: string } = $props();
  let title = $derived(item.title ?? '');
  let description = $derived(item.description ?? '');
</script>

<form method="POST" {action} class="mt-4 space-y-3.5">
  {#if item.id}<input type="hidden" name="id" value={item.id} />{/if}
  <div class="grid gap-3.5 sm:grid-cols-2">
    <label class="block">
      <span class="block text-sm font-medium text-stone-800">Inbox title</span>
      <input name="title" required maxlength="120" defaultValue={title} class={`${inputClasses()} mt-1.5`} />
    </label>
    <label class="block">
      <span class="block text-sm font-medium text-stone-800">Tentative owner</span>
      <select name="owner" class={`${inputClasses()} mt-1.5`}>
        <option value="" selected={!item.ownerId}>Anyone</option>
        {#each members as member (member.id)}
          <option value={member.id} selected={member.id === item.ownerId}>{member.name}</option>
        {/each}
      </select>
    </label>
    <label class="block sm:col-span-2">
      <span class="block text-sm font-medium text-stone-800">Details</span>
      <textarea name="description" rows="3" maxlength="1000" bind:value={description} class={`${inputClasses()} mt-1.5 min-h-20 resize-y`}></textarea>
    </label>
  </div>
  <div class="pt-0.5">
    <button class={`${buttonClasses('primary', 'md')} w-full sm:w-auto`}>{button}</button>
  </div>
</form>
