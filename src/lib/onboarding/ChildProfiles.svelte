<script lang="ts">
  import Disclosure from '../../routes/calendar/Disclosure.svelte';
  import Badge from '../ui/Badge.svelte';
  import Notice from '../ui/Notice.svelte';
  import { buttonClasses, cardClasses, inputClasses } from '../ui/styles';

  type Child = { id: string; name: string; username: string | null };
  type Result = {
    childMessage?: string;
    childError?: string;
    childAction?: string;
    childId?: string;
    name?: string;
    username?: string;
    signInAttempted?: boolean;
    requestId?: string;
  };
  let {
    children,
    form,
    requestId,
    addAction,
    renameAction,
    credentialsAction
  }: {
    children: Child[];
    form?: Result | null;
    requestId: string;
    addAction: string;
    renameAction: string;
    credentialsAction: string;
  } = $props();
  let addDraft = $derived(form?.childAction === 'add' ? form : null);
</script>

<div class="grid gap-4">
  {#if form?.childError}
    <Notice tone="alert">{form.childError}</Notice>
  {/if}
  {#if form?.childMessage}
    <Notice tone="status">{form.childMessage}</Notice>
  {/if}

  {#each children as child (child.id)}
    <article aria-label={child.name} class={cardClasses('default', 'compact')}>
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 class="text-lg font-bold text-stone-950">{child.name}</h2>
          <p class="mt-0.5 text-sm text-stone-600">
            {child.username ? 'Username: ' + child.username : 'Sign-in not set up yet'}
          </p>
        </div>
        <Badge tone={child.username ? 'success' : 'neutral'}>
          {child.username ? 'Sign-in ready' : 'No sign-in'}
        </Badge>
      </div>
      {#if child.username}
        <p class="mt-2 text-xs text-stone-500">
          Share their username and password privately. They’ll choose Child sign-in.
        </p>
      {/if}

      <Disclosure
        class="hub-disclosure mt-3 rounded-xl border border-stone-200/90 bg-stone-50/70 px-3.5 py-2.5"
        expanded={form?.childId === child.id && Boolean(form?.childError)}
      >
        <summary class="text-sm font-semibold text-teal-900">Edit profile or sign-in</summary>
        <form aria-label={'Rename ' + child.name} method="POST" action={renameAction} class="mt-4 grid gap-3">
          <input type="hidden" name="child" value={child.id} />
          <label class="grid gap-1.5 text-sm">
            <span>Name</span>
            <input
              name="name"
              required
              maxlength="100"
              defaultValue={form?.childAction === 'rename' && form?.childId === child.id ? form.name : child.name}
              class={inputClasses()}
            />
          </label>
          <div class="pt-0.5">
            <button class={buttonClasses('secondary', 'sm')}>Save name</button>
          </div>
        </form>

        <form
          aria-label={'Sign-in for ' + child.name}
          method="POST"
          action={credentialsAction}
          class="mt-4 grid gap-3 border-t border-stone-200/80 pt-4"
        >
          <input type="hidden" name="child" value={child.id} />
          <label class="grid gap-1.5 text-sm">
            <span>Username</span>
            <input
              name="username"
              autocomplete="off"
              autocapitalize="none"
              required
              maxlength="32"
              defaultValue={(form?.childAction === 'credentials' && form?.childId === child.id ? form.username : child.username) ?? ''}
              class={inputClasses()}
            />
          </label>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="grid gap-1.5 text-sm">
              <span>New password</span>
              <input
                name="password"
                type="password"
                autocomplete="new-password"
                required
                minlength="12"
                maxlength="128"
                class={inputClasses()}
              />
            </label>
            <label class="grid gap-1.5 text-sm">
              <span>Confirm new password</span>
              <input
                name="confirmation"
                type="password"
                autocomplete="new-password"
                required
                minlength="12"
                maxlength="128"
                class={inputClasses()}
              />
            </label>
          </div>
          {#if child.username}
            <p class="text-xs text-stone-600">Saving a new password signs this child out on all devices.</p>
          {/if}
          <div class="pt-0.5">
            <button class={buttonClasses('secondary', 'sm')}>Save sign-in</button>
          </div>
        </form>
      </Disclosure>
    </article>
  {/each}

  <form aria-label="Add a child" method="POST" action={addAction} class={`grid gap-4 ${cardClasses('subtle', 'compact')}`}>
    <input type="hidden" name="requestId" value={form?.requestId ?? requestId} />
    <label class="grid gap-1.5">
      <span>Child’s name</span>
      <input
        name="name"
        required
        maxlength="100"
        defaultValue={addDraft?.name ?? ''}
        class={inputClasses()}
      />
    </label>
    <Disclosure
      expanded={Boolean(addDraft?.username || addDraft?.signInAttempted)}
      class="hub-disclosure grid gap-3 rounded-xl border border-teal-200/80 bg-white/80 px-3.5 py-2.5"
    >
      <summary class="text-sm font-semibold text-teal-900">Set up sign-in now</summary>
      <p class="mt-2 text-xs leading-relaxed text-stone-600">
        Choose a username and password to share with your child. You can leave both blank and set them later.
      </p>
      <label class="mt-3 grid gap-1.5 text-sm">
        <span>Username</span>
        <input
          name="username"
          autocomplete="off"
          maxlength="32"
          autocapitalize="none"
          defaultValue={addDraft?.username ?? ''}
          class={inputClasses()}
        />
      </label>
      <div class="mt-3 grid gap-3 sm:grid-cols-2">
        <label class="grid gap-1.5 text-sm">
          <span>Password</span>
          <input
            name="password"
            type="password"
            autocomplete="new-password"
            minlength="12"
            maxlength="128"
            class={inputClasses()}
          />
        </label>
        <label class="grid gap-1.5 text-sm">
          <span>Confirm password</span>
          <input
            name="confirmation"
            type="password"
            autocomplete="new-password"
            minlength="12"
            maxlength="128"
            class={inputClasses()}
          />
        </label>
      </div>
    </Disclosure>
    <div class="pt-0.5">
      <button class={buttonClasses('primary', 'md')}>Add child</button>
    </div>
  </form>
</div>
