<script lang="ts">
  import { resolve } from '$app/paths';
  import ChildProfiles from '../../../lib/onboarding/ChildProfiles.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import { cardClasses } from '../../../lib/ui/styles';

  let { data, form } = $props();
  let query = $derived('household=' + encodeURIComponent(data.household.id));
</script>

<svelte:head><title>Child profiles · Fleck Home Hub</title></svelte:head>

<main class="hub-page max-w-2xl">
  <a
    href={resolve(`/settings/household?${query}`)}
    class="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-800 transition-colors hover:text-teal-950"
  >
    <Icon name="arrow-left" class="h-4 w-4 shrink-0" />
    Back to household access
  </a>

  <div class={`mt-5 ${cardClasses('default', 'spacious')}`}>
    <PageHeader
      title="Child profiles"
      description={`Add a child to ${data.household.name} so they can have their own chores and dashboard. No email address needed.`}
    />
    <div class="mt-6">
      <ChildProfiles
        children={data.children}
        requestId={data.requestId}
        {form}
        addAction={`?/add&${query}`}
        renameAction={`?/rename&${query}`}
        credentialsAction={`?/credentials&${query}`}
      />
    </div>
  </div>
</main>
