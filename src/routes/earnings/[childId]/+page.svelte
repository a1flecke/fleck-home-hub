<script lang="ts">
  import { resolve } from '$app/paths';
  import { formatMediumDate } from '../../../lib/dates/format';
  import Badge from '../../../lib/ui/Badge.svelte';
  import Card from '../../../lib/ui/Card.svelte';
  import EmptyState from '../../../lib/ui/EmptyState.svelte';
  import Icon from '../../../lib/ui/Icon.svelte';
  import Notice from '../../../lib/ui/Notice.svelte';
  import PageHeader from '../../../lib/ui/PageHeader.svelte';
  import { buttonClasses, inputClasses } from '../../../lib/ui/styles';
  import Disclosure from '../../calendar/Disclosure.svelte';
  import type { PageData } from './$types';

  type FormResult = { message: string; correctionError?: { id: string; reason: string } };
  let { data, form }: { data: PageData; form: FormResult | null } = $props();
  const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;
</script>

<svelte:head><title>Payment history · Fleck Home Hub</title></svelte:head>

<main class="hub-page">
  <div class="mb-4">
    <a href={resolve('/dashboard')} class={buttonClasses('ghost', 'sm')}>
      <Icon name="arrow-left" class="h-4 w-4 shrink-0" />
      Back to My Day
    </a>
  </div>

  <PageHeader
    eyebrow="Earnings ledger"
    title={`${data.child.name}'s payments`}
    description="Verified earnings and recorded payments. Pending chores are not money owed until a parent verifies them."
  />

  {#if data.notice === 'corrected'}
    <Notice tone="status" class="mt-5">Payment correction recorded. The amount owed was restored.</Notice>
  {/if}
  {#if form?.message}
    <Notice tone="alert" class="mt-5">{form.message}</Notice>
  {/if}

  <Card as="section" ariaLabel="Earnings summary" tone="warm" class="mt-6">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-lg font-bold text-stone-950">Earnings summary</h2>
      <Badge tone={data.balance.owed > 0 ? 'primary' : 'neutral'}>
        {data.balance.owed > 0 ? 'Balance owed' : 'Settled'}
      </Badge>
    </div>

    <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="rounded-xl border border-amber-200/80 bg-white/85 px-4 py-3.5">
        <p class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm font-medium text-stone-700">
          Verified earnings owed:
          <span class="text-xl font-bold tracking-tight text-teal-900 tabular-nums">{money(data.balance.owed)}</span>
        </p>
      </div>
      <div class="rounded-xl border border-amber-200/80 bg-white/85 px-4 py-3.5">
        <p class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm font-medium text-stone-700">
          Paid so far:
          <span class="text-xl font-bold tracking-tight text-stone-900 tabular-nums">{money(data.balance.paid)}</span>
        </p>
      </div>
      <div class="rounded-xl border border-amber-200/80 bg-white/85 px-4 py-3.5">
        <p class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm font-medium text-stone-700">
          Total verified earnings:
          <span class="text-lg font-semibold tracking-tight text-stone-900 tabular-nums">{money(data.balance.earned)}</span>
        </p>
      </div>
      <div class="rounded-xl border border-amber-200/80 bg-white/85 px-4 py-3.5">
        <p class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 text-sm font-medium text-stone-700">
          Waiting for verification:
          <span class="font-semibold text-amber-950 tabular-nums">
            {money(data.pendingCents)} · {data.pendingCount} {data.pendingCount === 1 ? 'chore' : 'chores'}
          </span>
        </p>
      </div>
    </div>
  </Card>

  <div class="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
    <p>Showing {data.items.length} of {data.total} payments.</p>
    {#if data.pageCount > 1}
      <nav aria-label="Payment history pages" class="flex flex-wrap items-center gap-2">
        {#if data.page > 1}
          <a
            href={resolve(`/earnings/[childId]?page=${data.page - 1}`, { childId: data.child.id })}
            class={buttonClasses('ghost', 'sm')}
          >
            <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
            Previous page
          </a>
        {/if}
        <span class="px-1 font-medium tabular-nums">Page {data.page} of {data.pageCount}</span>
        {#if data.page < data.pageCount}
          <a
            href={resolve(`/earnings/[childId]?page=${data.page + 1}`, { childId: data.child.id })}
            class={buttonClasses('ghost', 'sm')}
          >
            Next page
            <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
          </a>
        {/if}
      </nav>
    {/if}
  </div>

  <section aria-label="Recorded payments" class="mt-4 grid gap-3.5">
    {#each data.items as payment (payment.id)}
      {@const rejected = form?.correctionError?.id === payment.id ? form.correctionError : undefined}
      <Card as="article" class="min-w-0">
        <div class="flex flex-wrap items-start justify-between gap-2.5">
          <h2 class="text-base font-bold text-stone-950 sm:text-lg">
            <time datetime={payment.paidDate}>{formatMediumDate(payment.paidDate)}</time>
            ·
            <span class="tabular-nums">{money(payment.amountCents)}</span>
          </h2>
          {#if payment.reversalReason}
            <Badge tone="warning">Correction</Badge>
          {:else}
            <Badge tone="success">Payout</Badge>
          {/if}
        </div>

        {#if payment.note}
          <p class="mt-2 text-sm leading-relaxed text-stone-700">{payment.note}</p>
        {/if}

        {#if payment.reversalReason}
          <p class="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-sm font-semibold text-amber-950">
            Corrected: {payment.reversalReason}
          </p>
        {:else if data.role === 'parent'}
          <Disclosure class="mt-4 border-t border-stone-200/80 pt-3" expanded={!!rejected}>
            <summary class="min-h-9 rounded-lg px-1 py-1 text-sm font-semibold text-stone-700 hover:text-teal-800">Correct this payment</summary>
            <div class="mt-2 grid gap-3 rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5">
              <p class="text-sm text-stone-600">
                This reverses the whole record and restores the amount owed; it does not transfer money.
              </p>
              <form method="POST" action={'?/reversePayout&page=' + data.page} class="grid gap-3">
                <input type="hidden" name="id" value={payment.id} />
                <label class="block text-sm font-medium text-stone-900">
                  Correction reason
                  <input
                    name="reason"
                    required
                    maxlength="1000"
                    defaultValue={rejected?.reason ?? ''}
                    class={`${inputClasses(!!rejected)} mt-1.5`}
                  />
                </label>
                <div>
                  <button class={buttonClasses('secondary', 'md')}>Record correction</button>
                </div>
              </form>
            </div>
          </Disclosure>
        {/if}
      </Card>
    {:else}
      <EmptyState icon="wallet" description="No recorded payments yet." compact />
    {/each}
  </section>

  {#if data.pageCount > 1}
    <nav aria-label="Payment history pages" class="mt-7 flex flex-wrap items-center justify-center gap-2 text-sm text-stone-600">
      {#if data.page > 1}
        <a
          href={resolve(`/earnings/[childId]?page=${data.page - 1}`, { childId: data.child.id })}
          class={buttonClasses('ghost', 'sm')}
        >
          <Icon name="chevron-left" class="h-4 w-4 shrink-0" />
          Previous page
        </a>
      {/if}
      <span class="px-1 font-medium tabular-nums">Page {data.page} of {data.pageCount}</span>
      {#if data.page < data.pageCount}
        <a
          href={resolve(`/earnings/[childId]?page=${data.page + 1}`, { childId: data.child.id })}
          class={buttonClasses('ghost', 'sm')}
        >
          Next page
          <Icon name="chevron-right" class="h-4 w-4 shrink-0" />
        </a>
      {/if}
    </nav>
  {/if}
</main>
