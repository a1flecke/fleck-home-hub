/** Raised when no slot frees up in time, or when the queue of waiting callers is already full. */
export class SlotLimitError extends Error {
  constructor(message = 'No capacity available') { super(message); this.name = 'SlotLimitError'; }
}

export type SlotLimiter = {
  /** Takes a slot synchronously when one is free and nobody is queued; otherwise returns null. */
  tryAcquire(): (() => void) | null;
  /** Resolves with a release function once a slot is free; waits first-come, first-served. */
  acquire(): Promise<() => void>;
  state(): { active: number; waiting: number };
};

/**
 * Bounds how many callers run at once without refusing ordinary concurrency: a caller over the
 * limit waits for a slot (in arrival order) instead of failing. Waiting is bounded twice, by time
 * (`waitMs`) and by queue length (`maxWaiting`), so a flood of requests cannot pile up unbounded work.
 */
export function createSlotLimiter(limit: number, options: { waitMs: number; maxWaiting: number }): SlotLimiter {
  let active = 0;
  const waiting: { grant: () => void }[] = [];

  const releaser = () => {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = waiting.shift();
      if (next) next.grant();
      else active--;
    };
  };

  const tryAcquire = () => {
    // Never jump the queue: a free slot goes to whoever has been waiting first.
    if (active >= limit || waiting.length) return null;
    active++;
    return releaser();
  };

  return {
    tryAcquire,
    acquire() {
      const release = tryAcquire();
      if (release) return Promise.resolve(release);
      if (waiting.length >= options.maxWaiting) return Promise.reject(new SlotLimitError('Too many waiting callers'));
      return new Promise((resolve, reject) => {
        const entry = {
          // A released slot passes straight to the next waiter, so `active` stays at the limit.
          grant: () => { clearTimeout(timer); resolve(releaser()); }
        };
        const timer = setTimeout(() => {
          const index = waiting.indexOf(entry);
          if (index >= 0) waiting.splice(index, 1);
          reject(new SlotLimitError('Timed out waiting for capacity'));
        }, options.waitMs);
        waiting.push(entry);
      });
    },
    state: () => ({ active, waiting: waiting.length })
  };
}
