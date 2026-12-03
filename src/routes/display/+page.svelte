<script lang="ts">
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { formatDisplayClock, formatFullDate, formatShortDate } from '../../lib/dates/format';
  import { recipeAttribution } from '../../lib/meals/recipe-link';
  import RecipeCredit from '../../lib/meals/RecipeCredit.svelte';
  import RecipeDetails from '../../lib/meals/RecipeDetails.svelte';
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
    now = new Date();
    const clockTimer = setInterval(() => { now = new Date(); }, 15_000);
    if (current.mode === 'unpaired') return () => { clearInterval(clockTimer); };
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
        void fetch(resolve(requestedHousehold ? `/display/data?household=${encodeURIComponent(requestedHousehold)}` : '/display/data'), { cache: 'no-store', signal: controller.signal }).then(async response => {
          if (!active() || current.mode === 'unpaired') return;
          if (current.mode === 'device') {
            // The credential was revoked or expired: reload to the pairing-required screen.
            if (response.status === 401 || response.status === 403 || response.redirected) { window.location.assign(resolve('/display')); return; }
          } else if (current.mode === 'member' && (response.redirected || response.status === 401 || response.status === 403)) {
            window.location.assign(resolve('/sign-in'));
            return;
          }
          if (!response.ok) throw new Error('Display refresh failed');
          const next = await response.json();
          if (active() && next.mode !== 'unpaired') { current = next; refreshError = false; }
        }).catch(() => { if (active()) refreshError = true; }).finally(() => { clearTimeout(timeout); inFlight = false; });
      }
    }, 60_000);
    return () => { disposed = true; clearInterval(clockTimer); clearInterval(timer); controller?.abort(); };
  });
</script>
<svelte:head><title>Family display · Fleck Home Hub</title></svelte:head>
{#if current.mode === 'unpaired'}
<main data-display-ready={ready ? 'true' : undefined} class="mx-auto max-w-2xl px-5 py-16 text-center">
  <h1 class="text-4xl font-bold">Pairing required</h1>
  <p class="mt-4 text-xl">This display is not connected to the household. A parent can pair it from <strong>Household displays</strong> in settings.</p>
  <a href={resolve('/display/pair')} class="mt-8 inline-block rounded-xl border border-teal-700 px-4 py-3">Enter a pairing code</a>
</main>
{:else}
{@const view = current}
<main data-display-ready={ready ? 'true' : undefined} class="mx-auto max-w-7xl px-5 py-8">
  {#if view.mode === 'member'}<a href={resolve('/dashboard')} class="text-teal-700">Back to My Day</a>{/if}
  <header class="mt-4 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 class="text-4xl font-bold">Family display</h1>
      <p class="mt-1 text-xl text-stone-700"><time datetime={view.today}>{formatFullDate(view.today)}</time></p>
    </div>
    <p data-display-clock class="text-4xl font-bold tabular-nums tracking-tight text-teal-900 sm:text-5xl">{formatDisplayClock(now, view.timezone)}</p>
  </header>
  {#if refreshError}<p role="status" class="mt-3">Unable to update the display. Check the connection and refresh.</p>{/if}
  <div class="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
    <section aria-label="Weather" class="rounded-2xl bg-teal-50 p-6 shadow-sm ring-1 ring-teal-100">
      <h2 class="flex items-center gap-2 text-2xl font-bold">
        <svg aria-hidden="true" viewBox="0 0 24 24" class="h-7 w-7 shrink-0 text-amber-500" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="12" cy="12" r="4"></circle>
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"></path>
        </svg>
        Weather
      </h2>
      {#if view.weather.status === 'available'}
        {@const forecast = view.weather}
        {#if forecast.temperatureF !== null}
          <p class="mt-4 text-6xl font-bold tracking-tight sm:text-7xl">{forecast.temperatureF}°F</p>
          <p class="mt-1 text-lg font-medium text-teal-800">Near-term hourly forecast</p>
        {:else}
          <p class="mt-4 text-2xl font-semibold">Today's forecast</p>
        {/if}
        {#if forecast.description}<p class="mt-3 text-xl font-semibold sm:text-2xl">{forecast.description}</p>{/if}
        {#if forecast.highF !== null || forecast.lowF !== null}
          <p class="mt-3 text-xl sm:text-2xl">
            {#if forecast.highF !== null}High {forecast.highF}°F{/if}
            {#if forecast.highF !== null && forecast.lowF !== null}<span aria-hidden="true"> · </span>{/if}
            {#if forecast.lowF !== null}Low {forecast.lowF}°F{/if}
          </p>
        {/if}
        {#if forecast.temperatureF === null && forecast.highF === null && forecast.lowF === null && !forecast.description}
          <p class="mt-4 text-xl">Forecast details are unavailable right now.</p>
        {/if}
        {#if !forecast.fresh}
          <p role="status" class="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-base font-medium">Older forecast. Retrieved {forecast.retrievedAtLabel}.</p>
        {:else if forecast.forecastUpdatedLabel}
          <p class="mt-4 text-base">Forecast updated {forecast.forecastUpdatedLabel}.</p>
        {/if}
        <p class="mt-4 text-sm">Weather data from <a href="https://www.weather.gov/" rel="external noopener noreferrer" class="text-teal-700 underline">NOAA / National Weather Service</a>.</p>
      {:else}
        <p class="mt-4 text-xl">Weather is unavailable right now.</p>
      {/if}
    </section>
    <section aria-label="Today's events" class="rounded-2xl bg-white p-6 shadow-sm"><h2 class="text-2xl font-bold">Today's events</h2>
      {#each view.events.filter(event => event.date === view.today) as event (`${event.id}-${event.date}`)}<article class="mt-4"><h3 class="text-lg font-semibold">{event.title}</h3><p>{event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`}</p></article>{:else}<p class="mt-4">No shared events today.</p>{/each}
    </section>
    <section aria-label="Upcoming events" class="rounded-2xl bg-white p-6 shadow-sm"><h2 class="text-2xl font-bold">Coming up</h2>
      {#each view.events.filter(event => event.date > view.today) as event (`${event.id}-${event.date}`)}<article class="mt-4"><h3 class="text-lg font-semibold">{event.title}</h3><p><time datetime={event.date}>{formatShortDate(event.date)}</time> · {event.allDay ? 'All day' : `${event.startTime}–${event.endTime}`}</p></article>{:else}<p class="mt-4">No shared events coming up.</p>{/each}
    </section>
    <section aria-label="Shared chores" class="rounded-2xl bg-white p-6 shadow-sm"><h2 class="text-2xl font-bold">Today's chores</h2>
      {#each view.chores as chore (chore.id)}<article class="mt-4"><h3 class="text-lg font-semibold">{chore.title}</h3><p>{chore.status === 'verified' ? 'Approved' : chore.status === 'pending_verification' ? 'Waiting for a parent' : chore.status === 'needs_rework' ? 'Needs rework' : 'To do'}</p></article>{:else}<p class="mt-4">No shared chores today.</p>{/each}
      {#if view.chores.length}<p class="mt-4">{view.chores.filter(chore => chore.status === 'verified').length} of {view.chores.length} approved</p>{/if}
    </section>
    <section aria-label="Tonight's dinner" class="rounded-2xl bg-white p-6 shadow-sm"><h2 class="text-2xl font-bold">Tonight's dinner</h2>{#each view.meals as meal (meal.id)}{@const attribution = recipeAttribution(meal.source, meal.recipeUrl)}<article class="mt-4"><h3 class="text-lg font-semibold">{meal.title}</h3>{#if meal.time}<p class="text-stone-700">{meal.time}</p>{/if}{#if meal.servings}<p class="text-sm text-stone-700">Serves {meal.servings}</p>{/if}<RecipeCredit source={meal.source} recipeUrl={meal.recipeUrl} /><RecipeDetails details={meal.recipeDetails} />{#if meal.ingredients}{#if attribution?.verifiedSource}<p class="mt-3 text-xs font-semibold uppercase tracking-wide text-stone-600">Family-entered ingredients</p>{/if}<p class="mt-1 whitespace-pre-line text-sm text-stone-700">{meal.ingredients}</p>{/if}</article>{:else}<p class="mt-4">No meals shared for today.</p>{/each}</section>
  </div>
  <div class="mt-8 flex flex-wrap gap-3"><a href={requestedHousehold ? resolve(`/display?household=${encodeURIComponent(requestedHousehold)}`) : resolve('/display')} data-sveltekit-reload class="inline-block rounded-xl border border-teal-700 px-4 py-3">Refresh display</a><button disabled={!ready} onclick={() => { updating = !updating; if (!updating) generation++; }} class="rounded-xl border border-teal-700 px-4 py-3 disabled:opacity-50">{updating ? 'Pause automatic updates' : 'Resume automatic updates'}</button>{#if view.canManage}<a href={requestedHousehold ? resolve(`/display/settings?household=${encodeURIComponent(requestedHousehold)}`) : resolve('/display/settings')} class="inline-block rounded-xl border border-teal-700 px-4 py-3">Choose what to share</a>{/if}</div>
</main>
{/if}
