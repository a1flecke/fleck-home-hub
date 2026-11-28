import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSlotLimiter, SlotLimitError } from '../src/lib/server/slot-limiter';

describe('slot limiter', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('admits up to the limit at once and queues the next caller instead of refusing it', async () => {
    const slots = createSlotLimiter(2, { waitMs: 10_000, maxWaiting: 5 });
    const first = await slots.acquire();
    await slots.acquire();
    let third = false;
    const waiting = slots.acquire().then(release => { third = true; return release; });
    await Promise.resolve();
    expect(third).toBe(false);
    expect(slots.state()).toEqual({ active: 2, waiting: 1 });
    first();
    await waiting;
    expect(third).toBe(true);
    expect(slots.state()).toEqual({ active: 2, waiting: 0 });
  });

  it('serves waiting callers first come, first served', async () => {
    const slots = createSlotLimiter(1, { waitMs: 10_000, maxWaiting: 5 });
    const release = await slots.acquire();
    const order: string[] = [];
    const a = slots.acquire().then(done => { order.push('a'); return done; });
    const b = slots.acquire().then(done => { order.push('b'); return done; });
    release();
    (await a)();
    (await b)();
    expect(order).toEqual(['a', 'b']);
    expect(slots.state()).toEqual({ active: 0, waiting: 0 });
  });

  it('rejects a caller that waits longer than the bound, and frees its place in the queue', async () => {
    const slots = createSlotLimiter(1, { waitMs: 1_000, maxWaiting: 5 });
    await slots.acquire();
    const late = slots.acquire();
    const outcome = expect(late).rejects.toBeInstanceOf(SlotLimitError);
    await vi.advanceTimersByTimeAsync(1_000);
    await outcome;
    expect(slots.state()).toEqual({ active: 1, waiting: 0 });
  });

  it('refuses at once when the queue is full, so a flood cannot pile up unbounded work', async () => {
    const slots = createSlotLimiter(1, { waitMs: 10_000, maxWaiting: 1 });
    await slots.acquire();
    void slots.acquire().catch(() => undefined);
    await expect(slots.acquire()).rejects.toBeInstanceOf(SlotLimitError);
    expect(slots.state()).toEqual({ active: 1, waiting: 1 });
  });

  it('takes a free slot synchronously, and never ahead of a queued caller', async () => {
    const slots = createSlotLimiter(1, { waitMs: 10_000, maxWaiting: 5 });
    const release = slots.tryAcquire();
    expect(release).toBeTypeOf('function');
    expect(slots.tryAcquire()).toBeNull();
    const queued = slots.acquire();
    release!();
    // The freed slot went to the queued caller, so a newcomer still cannot take one.
    expect(slots.tryAcquire()).toBeNull();
    (await queued)();
    expect(slots.tryAcquire()).toBeTypeOf('function');
  });

  it('ignores a second release of the same slot', async () => {
    const slots = createSlotLimiter(1, { waitMs: 10_000, maxWaiting: 5 });
    const release = await slots.acquire();
    release();
    release();
    expect(slots.state()).toEqual({ active: 0, waiting: 0 });
  });
});
