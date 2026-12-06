import { describe, expect, it } from 'vitest';
import { applyOfflineQueue, enqueueGroceryOp, parseOfflineQueue, type QueuedGroceryOp } from '../src/lib/grocery/offline-queue';

describe('grocery offline write queue (#176)', () => {
  it('coalesces repeated toggles for the same item while preserving its original version', () => {
    let queue: QueuedGroceryOp[] = [];
    queue = enqueueGroceryOp(queue, {
      kind: 'toggle',
      opId: 'op-1',
      id: 'item-1',
      version: 3,
      name: 'Milk',
      quantity: '1',
      unit: 'gal',
      category: 'Dairy & Eggs',
      completed: true
    });
    queue = enqueueGroceryOp(queue, {
      kind: 'toggle',
      opId: 'op-2',
      id: 'item-1',
      version: 4,
      name: 'Milk',
      quantity: '1',
      unit: 'gal',
      category: 'Dairy & Eggs',
      completed: false
    });
    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({ kind: 'toggle', id: 'item-1', version: 3, completed: false });
  });

  it('applies queued toggles and additions optimistically over server items', () => {
    const serverItems = [
      { id: 'item-1', name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs', completed: false, version: 2 }
    ];
    const queue: QueuedGroceryOp[] = [
      { kind: 'toggle', opId: 'op-1', id: 'item-1', version: 2, name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs', completed: true },
      { kind: 'add', opId: 'op-2', name: 'Bananas', quantity: '1', unit: 'bunch', category: 'Produce' }
    ];
    const merged = applyOfflineQueue(serverItems, queue);
    expect(merged).toEqual([
      { id: 'item-1', name: 'Milk', quantity: '1', unit: 'gal', category: 'Dairy & Eggs', completed: true, version: 2 },
      { id: 'offline-op-2', name: 'Bananas', quantity: '1', unit: 'bunch', category: 'Produce', completed: false, version: 0 }
    ]);
  });

  it('safely parses stored JSON and drops malformed entries', () => {
    expect(parseOfflineQueue('not-json')).toEqual([]);
    expect(parseOfflineQueue(JSON.stringify([{ kind: 'add', opId: 'a', name: 'Eggs', quantity: '1', unit: 'dozen', category: 'Dairy & Eggs' }, { bad: true }]))).toEqual([
      { kind: 'add', opId: 'a', name: 'Eggs', quantity: '1', unit: 'dozen', category: 'Dairy & Eggs' }
    ]);
  });
});
