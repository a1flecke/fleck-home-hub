<script lang="ts">
  import { resolve } from '$app/paths';
  import ChildProfiles from '../../lib/onboarding/ChildProfiles.svelte';
  import Badge from '../../lib/ui/Badge.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../lib/ui/styles';

  let { data, form } = $props();
  let pending = $derived(data.invitations.find((invite) => invite.status === 'Pending'));
  const steps = { parents: 1, children: 2, activities: 3 };
  let currentStep = $derived(steps[data.step]);
</script>

<svelte:head><title>Set up your family · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-2xl px-5 py-8 sm:py-12">
  <a
    href={resolve('/dashboard')}
    class="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 transition-colors hover:text-teal-950"
  >
    <span class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-teal-50 text-teal-800 ring-1 ring-teal-200/80">
      <Icon name="home" class="h-3.5 w-3.5 shrink-0" />
    </span>
    Fleck Home Hub
  </a>

  <div class={`mt-5 ${cardClasses('default', 'spacious')}`}>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-xs font-semibold tracking-wider text-teal-800 uppercase">
        {data.household.name} · Step {currentStep} of 3
      </p>
      <div class="flex items-center gap-1.5" aria-hidden="true">
        {#each [1, 2, 3] as stepNumber (stepNumber)}
          <span
            class={`h-1.5 w-7 rounded-full transition-colors ${stepNumber <= currentStep ? 'bg-teal-700' : 'bg-stone-200'}`}
          ></span>
        {/each}
      </div>
    </div>

    {#if form && 'message' in form && form.message}
      <Notice tone="alert" class="mt-5">{form.message}</Notice>
    {/if}

    {#if data.step === 'parents'}
      <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Invite another parent</h1>
      <p class="mt-2 text-sm leading-relaxed text-stone-600">
        Give your partner or another caregiver their own account. Share an invite privately so they can choose their own password.
      </p>

      {#if form && 'invitationLink' in form && form.invitationLink}
        <section aria-label="Parent invitation ready" class={`mt-5 ${cardClasses('subtle', 'compact')}`}>
          <p role="status" class="text-sm font-semibold text-teal-950">Your invitation is ready to share.</p>
          <label class="mt-3 grid gap-1.5 text-sm">
            <span>Share this link</span>
            <input
              type="text"
              readonly
              autocomplete="off"
              spellcheck="false"
              defaultValue={form.invitationLink}
              class={inputClasses()}
              onfocus={(event) => event.currentTarget.select()}
              onclick={(event) => event.currentTarget.select()}
            />
          </label>
          <p class="mt-2 text-xs text-teal-900/80">Select and copy the link. It expires in seven days.</p>
        </section>
      {/if}

      {#if data.invitations.length}
        <section aria-label="Parent invitations" class="mt-5 rounded-2xl border border-stone-200/90 bg-stone-50/70 p-4">
          <h2 class="text-sm font-bold text-stone-900">Invitation status</h2>
          <ul class="mt-2.5 divide-y divide-stone-200/70">
            {#each data.invitations as invite (invite.id)}
              <li class="flex items-center justify-between gap-2 py-2 text-sm text-stone-700 first:pt-0 last:pb-0">
                <span>Parent invitation · {invite.status}</span>
                <Badge tone={invite.status === 'Accepted' ? 'success' : invite.status === 'Pending' ? 'warning' : 'neutral'}>
                  {invite.status}
                </Badge>
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      {#if pending}
        <details class="hub-disclosure mt-5 rounded-2xl border border-stone-200/90 bg-stone-50/60 p-4">
          <summary class="text-sm font-semibold text-teal-900">Replace the pending link</summary>
          <p class="mt-2 text-sm text-stone-600">
            The old link will stop working. Share the new one with the parent you want to invite.
          </p>
          <form method="POST" action="?/invite" class="mt-3">
            <input type="hidden" name="replace" value={pending.id} />
            <button class={buttonClasses('secondary', 'md')}>Replace invitation</button>
          </form>
        </details>
      {:else}
        <form method="POST" action="?/invite" class="mt-5">
          <button class={buttonClasses('secondary', 'md')}>Create parent invitation</button>
        </form>
      {/if}
    {:else if data.step === 'children'}
      <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Add your children</h1>
      <p class="mt-2 text-sm leading-relaxed text-stone-600">
        Each child can have their own chores and dashboard. Just add a name and set up a username and password whenever they’re ready.
      </p>
      <div class="mt-6">
        <ChildProfiles
          children={data.children}
          requestId={data.requestId}
          form={form && ('childError' in form || 'childMessage' in form) ? form : null}
          addAction="?/add"
          renameAction="?/rename"
          credentialsAction="?/credentials"
        />
      </div>
    {:else}
      <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Try something together</h1>
      <p class="mt-2 text-sm leading-relaxed text-stone-600">
        Start with whatever would help today. Your setup progress stays here while you use the hub. Pick Continue family setup from your dashboard to come back.
      </p>
      <ul class="mt-6 grid gap-3 sm:grid-cols-2">
        {#if data.children.length}
          <li>
            <a
              class="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-4 font-semibold text-stone-900 shadow-2xs transition-all hover:border-teal-300 hover:bg-teal-50/40"
              href={resolve('/dashboard#add-chore')}
            >
              <span class="flex items-center gap-3">
                <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                  <Icon name="check-circle" class="h-4 w-4 shrink-0" />
                </span>
                Create your first chore
              </span>
              <Icon name="chevron-right" class="h-4 w-4 text-stone-400" />
            </a>
          </li>
        {/if}
        <li>
          <a
            class="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-4 font-semibold text-stone-900 shadow-2xs transition-all hover:border-teal-300 hover:bg-teal-50/40"
            href={resolve('/groceries')}
          >
            <span class="flex items-center gap-3">
              <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                <Icon name="shopping-bag" class="h-4 w-4 shrink-0" />
              </span>
              Add groceries
            </span>
            <Icon name="chevron-right" class="h-4 w-4 text-stone-400" />
          </a>
        </li>
        <li>
          <a
            class="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-4 font-semibold text-stone-900 shadow-2xs transition-all hover:border-teal-300 hover:bg-teal-50/40"
            href={resolve('/meals')}
          >
            <span class="flex items-center gap-3">
              <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-900">
                <Icon name="utensils" class="h-4 w-4 shrink-0" />
              </span>
              Plan tonight’s dinner
            </span>
            <Icon name="chevron-right" class="h-4 w-4 text-stone-400" />
          </a>
        </li>
        <li>
          <a
            class="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-4 font-semibold text-stone-900 shadow-2xs transition-all hover:border-teal-300 hover:bg-teal-50/40"
            href={resolve('/calendar')}
          >
            <span class="flex items-center gap-3">
              <span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
                <Icon name="calendar" class="h-4 w-4 shrink-0" />
              </span>
              Add a family calendar event
            </span>
            <Icon name="chevron-right" class="h-4 w-4 text-stone-400" />
          </a>
        </li>
      </ul>
    {/if}

    <form
      aria-label="Continue family setup"
      method="POST"
      action="?/advance"
      class="mt-8 flex flex-wrap items-center gap-3 border-t border-stone-200/80 pt-5"
    >
      <input type="hidden" name="step" value={data.step} />
      {#if data.step !== 'parents'}
        <button name="move" value="back" class={buttonClasses('ghost', 'md')}>Back</button>
      {/if}
      <button name="move" value="next" class={buttonClasses('primary', 'lg')}>
        {data.step === 'activities' ? 'Go to our dashboard' : 'Continue'}
      </button>
      {#if data.step !== 'activities'}
        <button name="move" value="finish" class={buttonClasses('ghost', 'sm')}>
          Skip setup and go to dashboard
        </button>
      {/if}
    </form>
  </div>
</main>
