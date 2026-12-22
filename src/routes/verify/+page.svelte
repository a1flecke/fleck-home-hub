<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatShortDate } from '../../lib/dates/format';
  import { groupReviewItems } from '../../lib/chores/review';
  import Card from '../../lib/ui/Card.svelte';
  import Notice from '../../lib/ui/Notice.svelte';
  import PageHeader from '../../lib/ui/PageHeader.svelte';
  import SegmentedNav from '../../lib/ui/SegmentedNav.svelte';
  import { buttonClasses, segmentedTabClasses } from '../../lib/ui/styles';
  import Disclosure from '../calendar/Disclosure.svelte';
  import type { PageData } from './$types';
  type ReviewError = { id: string; action: string; reason: string };
  type FormResult = { message: string; reviewError?: ReviewError };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  const localDate = (timestamp: string) => {
    const parsed = new Date(timestamp);
    return Number.isNaN(parsed.getTime()) ? '' : new Intl.DateTimeFormat('en-CA', { timeZone: data.timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(parsed);
  };
  let groups = $derived(groupReviewItems(data.items, localDate));
  let childGroups = $derived.by(() => {
    const children: { childId: string; childName: string; pendingCents: number; dates: typeof groups }[] = [];
    for (const group of groups) {
      let child = children.find(item => item.childId === group.childId);
      if (!child) {
        child = { childId: group.childId, childName: group.childName, pendingCents: 0, dates: [] };
        children.push(child);
      }
      child.dates.push(group);
      child.pendingCents += group.pendingCents;
    }
    return children;
  });
  let reasons = $derived.by(() => {
    let values: Record<string, string> = $state(Object.fromEntries(data.items.map(chore => [chore.id, form?.reviewError?.id === chore.id ? form.reviewError.reason : ''])));
    return values;
  });
  let summaryById = $derived(new Map(data.summaries.map(summary => [summary.id, summary])));
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const dateLabel = (date: string) => {
    const parsed = new Date(`${date}T00:00:00.000Z`);
    return Number.isNaN(parsed.getTime()) ? 'Unknown date' : new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(parsed);
  };
</script>
<svelte:head><title>Review completed chores · Fleck Home Hub</title></svelte:head>
<main class="mx-auto max-w-4xl px-5 py-8 text-stone-900">
  <SegmentedNav ariaLabel="Chore management" class="mb-6">
    <a href={resolve('/chores/week')} class={segmentedTabClasses(false)}>Chore week</a>
    <a href={resolve('/verify')} class={segmentedTabClasses(true)} aria-current="page">Review chores</a>
    <a href={resolve('/chores/history?scope=verified')} class={segmentedTabClasses(false)}>Chore history</a>
    <a href={resolve('/chores/series')} class={segmentedTabClasses(false)}>Recurring schedules</a>
    <a href={resolve('/chores/recovery')} class={segmentedTabClasses(false)}>Missed dates</a>
  </SegmentedNav>
  <PageHeader
    title="Review completed chores"
    description="Verify work to record its reward, or return it with a reason. Pending rewards are not earned until you verify them."
  />

  <Card ariaLabel="Review summary" tone="warm" class="mt-5">
    <h2 class="text-xl font-bold">Pending review</h2>
    <p class="mt-2 font-medium">{data.pendingCount} {data.pendingCount === 1 ? 'submission' : 'submissions'} · {money(data.pendingCents)} in pending rewards</p>
    <p class="mt-1 text-sm text-stone-700">Pending rewards are not part of a child's verified balance. Verification records the reward exactly once.</p>
    <p class="mt-2 text-sm font-semibold">Verified earnings owed so far: {money(data.verifiedOwed)}</p>
  </Card>

  {#if data.notice === 'verified'}<Notice tone="status" class="mt-4">Chore verified. Its reward was recorded once in verified earnings.</Notice>{/if}
  {#if data.notice === 'rework'}<Notice tone="warning" class="mt-4">Work returned for rework. No reward was created.</Notice>{/if}
  {#if form?.message}<Notice tone="alert" class="mt-4">{form.message}</Notice>{/if}

  <nav aria-label="Filter by child" class="mt-5 flex flex-wrap gap-2 text-sm">
    <a href={resolve('/verify')} class={!data.childId ? 'rounded-full bg-teal-700 px-3 py-1.5 font-semibold text-white' : 'rounded-full border border-teal-700 px-3 py-1.5 font-semibold text-teal-800'} aria-current={!data.childId ? 'page' : undefined}>All children ({data.pendingCount})</a>
    {#each data.children as child (child.id)}
      <a href={resolve(`/verify?child=${encodeURIComponent(child.id)}`)} class={data.childId === child.id ? 'rounded-full bg-teal-700 px-3 py-1.5 font-semibold text-white' : 'rounded-full border border-teal-700 px-3 py-1.5 font-semibold text-teal-800'} aria-current={data.childId === child.id ? 'page' : undefined}>{child.name} ({summaryById.get(child.id)?.pendingCount ?? 0})</a>
    {/each}
  </nav>
  <p class="mt-4 text-sm text-stone-700">Showing {data.items.length} of {data.total} submissions{data.childId ? ' for this child' : ''}.</p>
  {#if data.pageCount > 1}
    <nav aria-label="Review queue pages" class="mt-3 flex flex-wrap items-center gap-4 text-sm">
      {#if data.page > 1}<a href={resolve(`/verify?page=${data.page - 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)} class="font-semibold text-teal-800 underline">Previous page</a>{/if}
      <span>Page {data.page} of {data.pageCount}</span>
      {#if data.page < data.pageCount}<a href={resolve(`/verify?page=${data.page + 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)} class="font-semibold text-teal-800 underline">Next page</a>{/if}
    </nav>
  {/if}
  {#if !data.items.length}
    <Card as="div" class="mt-6"><p>No completed chores are waiting for review. Children see rewards only after verification.</p></Card>
  {/if}
  {#each childGroups as child (child.childId)}
    <section class="mt-6" aria-label={`Submissions for ${child.childName}`}>
      <h2 class="text-xl font-bold">{child.childName}</h2>
      <p class="text-sm text-stone-700">On this page: {child.dates.reduce((total, group) => total + group.items.length, 0)} submissions · {money(child.pendingCents)} pending</p>
      {#each child.dates as group (group.key)}
        <div class="mt-4">
          <h3 class="text-base font-semibold text-stone-700">{dateLabel(group.date)} · {group.items.length} {group.items.length === 1 ? 'submission' : 'submissions'} · {money(group.pendingCents)} pending</h3>
          <div class="mt-2 grid gap-3">
            {#each group.items as chore (chore.id)}
              <Card as="article" ariaLabel={`Review ${chore.title}`}>
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 class="text-lg font-bold">{chore.title}</h4>
                  <p class="text-sm text-stone-700">Due <time datetime={chore.dueDate}>{formatShortDate(chore.dueDate)}</time> · <strong>{!chore.rewardCents ? 'No reward' : `${money(chore.rewardCents)} pending reward`}</strong></p>
                </div>
                {#if chore.description}<p class="mt-1 text-stone-700">{chore.description}</p>{/if}
                <form method="POST" action={'?/review&page=' + data.page + (data.childId ? '&child=' + encodeURIComponent(data.childId) : '')} class="mt-4 grid gap-3">
                  <input type="hidden" name="id" value={chore.id} />
                  <div class="flex flex-wrap items-center gap-3">
                    <button name="action" value="verify" class={buttonClasses('primary')}>{!chore.rewardCents ? 'Verify' : `Verify and record ${money(chore.rewardCents)}`}</button>
                  </div>
                  <Disclosure expanded={form?.reviewError?.id === chore.id}>
                    <summary class="cursor-pointer py-1 text-sm font-semibold text-teal-800">Return for rework…</summary>
                    <div class="mt-3 grid gap-3 rounded-xl bg-stone-50 p-3">
                      <label class="text-sm font-medium">Reason for returning work <span class="font-normal text-stone-600">(required)</span>
                        <textarea name="reason" rows="2" maxlength="1000" bind:value={reasons[chore.id]} class="mt-1 block w-full rounded-lg border border-stone-300 bg-white p-3"></textarea>
                      </label>
                      <div>
                        <button name="action" value="rework" class={buttonClasses('secondary')}>Return for rework</button>
                      </div>
                    </div>
                  </Disclosure>
                </form>
              </Card>
            {/each}
          </div>
        </div>
      {/each}
    </section>
  {/each}
  {#if data.pageCount > 1}
    <nav aria-label="Review queue pages" class="mt-6 flex flex-wrap items-center gap-4 text-sm">
      {#if data.page > 1}<a href={resolve(`/verify?page=${data.page - 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)} class="font-semibold text-teal-800 underline">Previous page</a>{/if}
      <span>Page {data.page} of {data.pageCount}</span>
      {#if data.page < data.pageCount}<a href={resolve(`/verify?page=${data.page + 1}${data.childId ? `&child=${encodeURIComponent(data.childId)}` : ''}`)} class="font-semibold text-teal-800 underline">Next page</a>{/if}
    </nav>
  {/if}
</main>
