<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { formatDisplayClock, formatFullDate, formatShortDate } from '../../lib/dates/format';
  import { recipeAttribution } from '../../lib/meals/recipe-link';
  import RecipeCredit from '../../lib/meals/RecipeCredit.svelte';
  import RecipeDetails from '../../lib/meals/RecipeDetails.svelte';
  import Badge from '../../lib/ui/Badge.svelte';
  import Icon from '../../lib/ui/Icon.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import { buttonClasses } from '../../lib/ui/styles';

  let { data } = $props();
  let current = $derived(data);
  let ready = $state(false);
  let updating = $state(true);
  let refreshError = $state(false);
  let now = $state(new Date());
  let requestedHousehold = $derived(data.mode === 'member' ? data.requestedHousehold : null);
  let generation = 0;

  onMount(() => {
    ready = true;
    if (current.mode === 'unpaired') return;
    now = new Date();
    const clockTimer = setInterval(() => {
      now = new Date();
    }, 15_000);
    let inFlight = false;
    let controller: AbortController | undefined;
    let disposed = false;
    const timer = setInterval(() => {
      if (current.mode === 'unpaired') return;
      if (updating && !inFlight) {
        inFlight = true;
        const requestGeneration = generation;
        const active = () => !disposed && updating && requestGeneration === generation;
        controller = new AbortController();
        const timeout = setTimeout(() => controller?.abort(), 15_000);
        void fetch(
          resolve(
            requestedHousehold
              ? `/display/data?household=${encodeURIComponent(requestedHousehold)}`
              : '/display/data'
          ),
          { cache: 'no-store', signal: controller.signal }
        )
          .then(async (response) => {
            if (!active() || current.mode === 'unpaired') return;
            if (current.mode === 'device') {
              // The credential was revoked or expired: reload to the pairing-required screen.
              if (response.status === 401 || response.status === 403 || response.redirected) {
                window.location.assign(resolve('/display'));
                return;
              }
            } else if (
              current.mode === 'member' &&
              (response.redirected || response.status === 401 || response.status === 403)
            ) {
              window.location.assign(resolve('/sign-in'));
              return;
            }
            if (!response.ok) throw new Error('Display refresh failed');
            const next = await response.json();
            if (active() && next.mode !== 'unpaired') {
              current = next;
              refreshError = false;
            }
          })
          .catch(() => {
            if (active()) refreshError = true;
          })
          .finally(() => {
            clearTimeout(timeout);
            inFlight = false;
          });
      }
    }, 60_000);
    return () => {
      disposed = true;
      clearInterval(clockTimer);
      clearInterval(timer);
      controller?.abort();
    };
  });

  function choreStatus(status: string): {
    label: string;
    tone: 'success' | 'warning' | 'danger' | 'neutral';
  } {
    if (status === 'verified') return { label: 'Approved', tone: 'success' };
    if (status === 'pending_verification') return { label: 'Waiting for a parent', tone: 'warning' };
    if (status === 'needs_rework') return { label: 'Needs rework', tone: 'danger' };
    return { label: 'To do', tone: 'neutral' };
  }
</script>

<svelte:head>
  <title>{current.mode === 'unpaired' ? 'Pairing required' : 'Family display'} · Fleck Home Hub</title>
</svelte:head>

{#if current.mode === 'unpaired'}
  <div class="flex min-h-dvh items-center justify-center bg-gradient-to-b from-[#faf8f1] via-[#f7f4eb] to-[#eef3f0] px-5 py-12">
    <main
      data-display-ready={ready ? 'true' : undefined}
      class="w-full max-w-xl rounded-3xl border border-stone-200/90 bg-white/95 p-8 text-center shadow-[var(--shadow-float)] sm:p-12"
    >
      <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-teal-200/80 bg-teal-50 text-teal-800">
        <Icon name="tv" class="h-8 w-8" strokeWidth={1.7} />
      </div>
      <h1 class="mt-6 text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl">
        Pairing required
      </h1>
      <p class="mx-auto mt-4 max-w-md text-base leading-relaxed text-stone-600 sm:text-lg">
        This display is not connected to the household. A parent can pair it from
        <strong class="font-semibold text-stone-900">Household displays</strong> in settings.
      </p>
      <a href={resolve('/display/pair')} class={`mt-8 ${buttonClasses('primary', 'lg')}`}>
        Enter a pairing code
      </a>
    </main>
  </div>
{:else}
  {@const view = current}
  {@const todayEvents = view.events.filter((event) => event.date === view.today)}
  {@const upcomingEvents = view.events.filter((event) => event.date > view.today)}
  {@const approvedChores = view.chores.filter((chore) => chore.status === 'verified').length}
  {@const choreProgress = view.chores.length ? Math.round((approvedChores / view.chores.length) * 100) : 0}
  <div class="flex min-h-dvh flex-col bg-gradient-to-b from-[#faf8f1] via-[#f7f4eb] to-[#eef3f0]">
    <main
      data-display-ready={ready ? 'true' : undefined}
      class="mx-auto flex w-full max-w-[96rem] flex-1 flex-col px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-9"
    >
      <header class="flex flex-col gap-4 border-b border-stone-200/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div class="min-w-0">
          {#if view.mode === 'member'}
            <a
              href={resolve('/dashboard')}
              class="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 transition-colors hover:text-teal-950"
            >
              <Icon name="arrow-left" class="h-4 w-4" />
              Back to My Day
            </a>
          {/if}
          <h1 class="text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl lg:text-[2.75rem]">
            Family display
          </h1>
          <p class="mt-1.5 text-lg font-medium text-stone-600 sm:text-xl lg:text-2xl">
            <time datetime={view.today}>{formatFullDate(view.today)}</time>
          </p>
        </div>
        <p
          data-display-clock
          class="text-5xl font-bold leading-none tracking-tight text-teal-950 tabular-nums sm:text-6xl lg:text-7xl"
        >
          {formatDisplayClock(now, view.timezone)}
        </p>
      </header>

      {#if refreshError}
        <Notice tone="warning" class="mt-5">
          Unable to update the display. Check the connection and refresh.
        </Notice>
      {/if}

      <div class="mt-6 grid flex-1 grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12 lg:gap-6">
        <section
          aria-label="Weather"
          class="flex flex-col justify-between rounded-3xl border border-teal-200/80 bg-gradient-to-br from-[#e7f4f1] via-[#f3faf8] to-white p-6 shadow-[var(--shadow-card)] sm:p-7 lg:col-span-4"
        >
          <div>
            <div class="flex items-center gap-3">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100/90 text-amber-600">
                <Icon name="sun" class="h-6 w-6" strokeWidth={2} />
              </span>
              <h2 class="text-xl font-bold text-teal-950 sm:text-2xl">Weather</h2>
            </div>

            {#if view.weather.status === 'available'}
              {@const forecast = view.weather}
              {#if forecast.temperatureF !== null}
                <p class="mt-6 text-6xl font-bold leading-none tracking-tight text-teal-950 tabular-nums xl:text-7xl">
                  {forecast.temperatureF}°F
                </p>
                <p class="mt-2 text-sm font-semibold tracking-wide text-teal-800/90 uppercase">
                  Near-term hourly forecast
                </p>
              {:else}
                <p class="mt-6 text-2xl font-bold text-teal-950">Today's forecast</p>
              {/if}

              {#if forecast.description}
                <p class="mt-4 text-2xl font-semibold text-stone-900">{forecast.description}</p>
              {/if}

              {#if forecast.highF !== null || forecast.lowF !== null}
                <p class="mt-4 inline-flex flex-wrap items-center gap-2 rounded-2xl border border-teal-200/70 bg-white/80 px-4 py-2 text-lg font-semibold text-stone-800 tabular-nums sm:text-xl">
                  {#if forecast.highF !== null}
                    <span>High {forecast.highF}°F</span>
                  {/if}
                  {#if forecast.highF !== null && forecast.lowF !== null}
                    <span aria-hidden="true" class="text-stone-400">·</span>
                  {/if}
                  {#if forecast.lowF !== null}
                    <span>Low {forecast.lowF}°F</span>
                  {/if}
                </p>
              {/if}

              {#if forecast.temperatureF === null && forecast.highF === null && forecast.lowF === null && !forecast.description}
                <p class="mt-5 text-lg text-stone-700">Forecast details are unavailable right now.</p>
              {/if}

              {#if !forecast.fresh}
                <p
                  role="status"
                  class="mt-5 rounded-2xl border border-amber-300/90 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950"
                >
                  Older forecast. Retrieved {forecast.retrievedAtLabel}.
                </p>
              {:else if forecast.forecastUpdatedLabel}
                <p class="mt-5 text-sm font-medium text-teal-900/80">
                  Forecast updated {forecast.forecastUpdatedLabel}.
                </p>
              {/if}
            {:else}
              <p class="mt-6 text-xl font-medium text-stone-600">Weather is unavailable right now.</p>
            {/if}
          </div>

          {#if view.weather.status === 'available'}
            <p class="mt-6 border-t border-teal-200/60 pt-4 text-xs font-medium text-stone-600">
              Weather data from
              <a
                href="https://www.weather.gov/"
                rel="external noopener noreferrer"
                class="text-teal-800 underline decoration-teal-700/40 underline-offset-2 hover:text-teal-950"
              >
                NOAA / National Weather Service
              </a>.
            </p>
          {/if}
        </section>

        <section
          aria-label="Today's events"
          class="flex flex-col rounded-3xl border border-stone-200/90 bg-white/95 p-6 shadow-[var(--shadow-card)] sm:p-7 lg:col-span-4"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-teal-800">
                <Icon name="calendar" class="h-6 w-6" strokeWidth={1.9} />
              </span>
              <h2 class="text-xl font-bold text-stone-950 sm:text-2xl">Today's events</h2>
            </div>
            {#if todayEvents.length}
              <Badge tone="primary">{todayEvents.length}</Badge>
            {/if}
          </div>

          <div class="mt-6 flex-1 space-y-4">
            {#each todayEvents as event (`${event.id}-${event.date}`)}
              <article class="rounded-2xl border-l-4 border-teal-600/85 bg-stone-50/75 px-4 py-3.5">
                <h3 class="text-lg font-bold leading-snug text-stone-950 sm:text-xl">{event.title}</h3>
                <p class="mt-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-900 tabular-nums sm:text-base">
                  <Icon name="clock" class="h-4 w-4 text-teal-700" />
                  {event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`}
                </p>
              </article>
            {:else}
              <p class="text-lg text-stone-500">No shared events today.</p>
            {/each}
          </div>
        </section>

        <section
          aria-label="Tonight's dinner"
          class="flex flex-col rounded-3xl border border-amber-200/90 bg-gradient-to-br from-[#fdf5e2] via-[#fdf9f0] to-white p-6 shadow-[var(--shadow-card)] sm:p-7 md:col-span-2 lg:col-span-4"
        >
          <div class="flex items-center gap-3">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-200/70 text-amber-900">
              <Icon name="utensils" class="h-6 w-6" strokeWidth={1.9} />
            </span>
            <h2 class="text-xl font-bold text-stone-950 sm:text-2xl">Tonight's dinner</h2>
          </div>

          <div class="mt-6 flex-1 space-y-5">
            {#each view.meals as meal (meal.id)}
              {@const attribution = recipeAttribution(meal.source, meal.recipeUrl)}
              <article class="border-t border-amber-200/70 pt-4 first:border-t-0 first:pt-0">
                <h3 class="text-2xl font-bold leading-snug text-stone-950">{meal.title}</h3>
                {#if meal.time || meal.servings}
                  <div class="mt-2.5 flex flex-wrap items-center gap-2">
                    {#if meal.time}
                      <span class="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-white/80 px-3 py-1 text-sm font-semibold text-amber-950 tabular-nums">
                        <Icon name="clock" class="h-3.5 w-3.5" />
                        {meal.time}
                      </span>
                    {/if}
                    {#if meal.servings}
                      <span class="inline-flex items-center rounded-full border border-amber-300/70 bg-white/80 px-3 py-1 text-sm font-semibold text-stone-800">
                        Serves {meal.servings}
                      </span>
                    {/if}
                  </div>
                {/if}
                <div class="mt-2 text-sm text-stone-700">
                  <RecipeCredit source={meal.source} recipeUrl={meal.recipeUrl} />
                </div>
                <div class="mt-1 text-sm text-stone-700">
                  <RecipeDetails details={meal.recipeDetails} />
                </div>
                {#if meal.ingredients}
                  {#if attribution?.verifiedSource}
                    <p class="mt-3 text-xs font-semibold tracking-wide text-stone-600 uppercase">
                      Family-entered ingredients
                    </p>
                  {/if}
                  <p class="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-stone-700">
                    {meal.ingredients}
                  </p>
                {/if}
              </article>
            {:else}
              <p class="text-lg text-stone-500">No meals shared for today.</p>
            {/each}
          </div>
        </section>

        <section
          aria-label="Shared chores"
          class="flex flex-col rounded-3xl border border-stone-200/90 bg-white/95 p-6 shadow-[var(--shadow-card)] sm:p-7 lg:col-span-6"
        >
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-800">
                <Icon name="check-circle" class="h-6 w-6" strokeWidth={1.9} />
              </span>
              <h2 class="text-xl font-bold text-stone-950 sm:text-2xl">Today's chores</h2>
            </div>
            {#if view.chores.length}
              <p class="text-base font-semibold text-stone-700 tabular-nums">
                {approvedChores} of {view.chores.length} approved
              </p>
            {/if}
          </div>

          {#if view.chores.length}
            <div
              class="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-stone-100"
              aria-hidden="true"
            >
              <div
                class="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={`width: ${choreProgress}%`}
              ></div>
            </div>
            <div class="mt-4 divide-y divide-stone-200/80">
              {#each view.chores as chore (chore.id)}
                {@const status = choreStatus(chore.status)}
                <article class="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-2 last:pb-0">
                  <h3 class="text-lg font-semibold text-stone-950 sm:text-xl">{chore.title}</h3>
                  <Badge tone={status.tone} class="px-3 py-1 text-sm">{status.label}</Badge>
                </article>
              {/each}
            </div>
          {:else}
            <p class="mt-6 text-lg text-stone-500">No shared chores today.</p>
          {/if}
        </section>

        <section
          aria-label="Upcoming events"
          class="flex flex-col rounded-3xl border border-stone-200/90 bg-white/95 p-6 shadow-[var(--shadow-card)] sm:p-7 lg:col-span-6"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-stone-100 text-stone-700">
                <Icon name="clock" class="h-6 w-6" strokeWidth={1.9} />
              </span>
              <h2 class="text-xl font-bold text-stone-950 sm:text-2xl">Coming up</h2>
            </div>
            {#if upcomingEvents.length}
              <Badge tone="neutral">{upcomingEvents.length}</Badge>
            {/if}
          </div>

          {#if upcomingEvents.length}
            <div class="mt-5 divide-y divide-stone-200/80">
              {#each upcomingEvents as event (`${event.id}-${event.date}`)}
                <article class="flex flex-col gap-1.5 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div class="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span class="inline-flex shrink-0 rounded-lg bg-stone-100 px-2.5 py-1 text-sm font-semibold text-stone-800 tabular-nums">
                      <time datetime={event.date}>{formatShortDate(event.date)}</time>
                    </span>
                    <h3 class="text-lg font-semibold text-stone-950 sm:text-xl">{event.title}</h3>
                  </div>
                  <p class="shrink-0 text-sm font-medium text-stone-600 tabular-nums sm:text-base">
                    {event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`}
                  </p>
                </article>
              {/each}
            </div>
          {:else}
            <p class="mt-6 text-lg text-stone-500">No shared events coming up.</p>
          {/if}
        </section>
      </div>

      <footer class="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200/80 pt-4">
        <div class="flex flex-wrap items-center gap-2">
          <a
            href={requestedHousehold
              ? resolve(`/display?household=${encodeURIComponent(requestedHousehold)}`)
              : resolve('/display')}
            data-sveltekit-reload
            class={buttonClasses('ghost', 'md')}
          >
            <Icon name="refresh" class="h-4 w-4" />
            Refresh display
          </a>
          <button
            disabled={!ready}
            onclick={() => {
              updating = !updating;
              if (!updating) generation++;
            }}
            class={buttonClasses('ghost', 'md')}
          >
            <Icon name={updating ? 'pause' : 'play'} class="h-4 w-4" />
            {updating ? 'Pause automatic updates' : 'Resume automatic updates'}
          </button>
        </div>

        {#if view.canManage}
          <a
            href={requestedHousehold
              ? resolve(`/display/settings?household=${encodeURIComponent(requestedHousehold)}`)
              : resolve('/display/settings')}
            class={buttonClasses('secondary', 'md')}
          >
            <Icon name="settings" class="h-4 w-4" />
            Choose what to share
          </a>
        {/if}
      </footer>
    </main>
  </div>
{/if}
