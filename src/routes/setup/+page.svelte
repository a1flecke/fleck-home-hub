<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../../lib/ui/styles';

  let { data, form } = $props();
  let timezone = $state<HTMLInputElement>();

  onMount(() => {
    if (timezone && document.activeElement !== timezone && !form?.timezone && timezone.value === data.timezone) {
      timezone.value = Intl.DateTimeFormat().resolvedOptions().timeZone;
    }
  });
</script>

<svelte:head><title>Set up your family · Fleck Home Hub</title></svelte:head>

<main class="mx-auto max-w-xl px-5 py-8 sm:py-14">
  <a
    href={resolve('/')}
    class="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 transition-colors hover:text-teal-950"
  >
    <span class="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-teal-50 text-teal-800 ring-1 ring-teal-200/80">
      <Icon name="home" class="h-3.5 w-3.5 shrink-0" />
    </span>
    Fleck Home Hub
  </a>

  <div class={`mt-5 ${cardClasses('default', 'spacious')}`}>
    <div class="flex items-center justify-between gap-4">
      <p class="text-xs font-semibold tracking-wider text-teal-800 uppercase">
        {form?.parentStep ? 'Step 2 of 2' : 'Step 1 of 2'}
      </p>
      <div class="flex items-center gap-1.5" aria-hidden="true">
        <span class="h-1.5 w-8 rounded-full bg-teal-700"></span>
        <span class={`h-1.5 w-8 rounded-full ${form?.parentStep ? 'bg-teal-700' : 'bg-stone-200'}`}></span>
      </div>
    </div>

    {#if form?.parentStep}
      <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Create your parent account</h1>
      <p class="mt-2 text-sm leading-relaxed text-stone-600">
        You’ll use this account to manage {form.household} and invite the people you live with.
      </p>
    {:else}
      <h1 class="mt-4 text-3xl font-bold tracking-tight text-stone-950">Create your household</h1>
      <p class="mt-2 text-sm leading-relaxed text-stone-600">
        Give your family’s space a name. Your time zone keeps chores, dinner, and calendar dates in sync.
      </p>
    {/if}

    {#if form?.message}
      <Notice tone="alert" class="mt-5">{form.message}</Notice>
    {/if}

    {#if form?.parentStep}
      <form aria-label="Create parent account" method="POST" action="?/parent" class="mt-6 grid gap-4">
        <input type="hidden" name="household" value={form.household} />
        <input type="hidden" name="timezone" value={form.timezone} />
        <label class="grid gap-1.5">
          <span>Your name</span>
          <input
            name="name"
            autocomplete="name"
            required
            maxlength="100"
            defaultValue={form.name ?? ''}
            class={inputClasses()}
          />
        </label>
        <label class="grid gap-1.5">
          <span>Email address</span>
          <input
            type="email"
            name="email"
            autocomplete="username"
            required
            maxlength="254"
            defaultValue={form.email ?? ''}
            class={inputClasses()}
          />
        </label>
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="grid gap-1.5">
            <span>Password</span>
            <input
              type="password"
              name="password"
              autocomplete="new-password"
              required
              minlength="12"
              maxlength="128"
              class={inputClasses()}
            />
          </label>
          <label class="grid gap-1.5">
            <span>Confirm password</span>
            <input
              type="password"
              name="confirmation"
              autocomplete="new-password"
              required
              minlength="12"
              maxlength="128"
              class={inputClasses()}
            />
          </label>
        </div>
        <label class="grid gap-1.5">
          <span>Setup code</span>
          <input
            type="password"
            name="code"
            autocomplete="off"
            required
            maxlength="60"
            aria-describedby="code-help"
            class={inputClasses()}
          />
        </label>
        <p id="code-help" class="text-xs leading-relaxed text-stone-600">
          Use the one-time code from the person who set up this home hub.
        </p>
        <div class="mt-2 flex flex-wrap items-center gap-3">
          <button class={buttonClasses('primary', 'lg')}>Create account</button>
          <button type="submit" name="back" value="yes" formnovalidate class={buttonClasses('ghost', 'lg')}>
            Back
          </button>
        </div>
      </form>
    {:else}
      <form aria-label="Create household" method="POST" action="?/household" class="mt-6 grid gap-5">
        <label class="grid gap-1.5">
          <span>Family name</span>
          <input
            name="household"
            required
            maxlength="100"
            defaultValue={form?.household ?? ''}
            placeholder="For example, the Rivera family"
            class={inputClasses()}
          />
        </label>
        <label class="grid gap-1.5">
          <span>Time zone</span>
          <input
            name="timezone"
            list="time-zones"
            required
            bind:this={timezone}
            defaultValue={form?.timezone ?? data.timezone}
            class={inputClasses()}
          />
        </label>
        <datalist id="time-zones">
          <option value="UTC"></option>
          {#each data.zones as zone (zone)}<option value={zone}></option>{/each}
        </datalist>
        <div class="pt-1">
          <button class={buttonClasses('primary', 'lg')}>Continue</button>
        </div>
      </form>
    {/if}
  </div>
</main>
