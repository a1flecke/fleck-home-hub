export type QueuedGroceryAdd = {
  kind: 'add';
  opId: string;
  name: string;
  quantity: string;
  unit: string;
  category: string;
};

export type QueuedGroceryToggle = {
  kind: 'toggle';
  opId: string;
  id: string;
  version: number;
  name: string;
  quantity: string;
  unit: string;
  category: string;
  completed: boolean;
};

export type QueuedGroceryOp = QueuedGroceryAdd | QueuedGroceryToggle;

export type QueueableGroceryItem = {
  id: string;
  name: string;
  quantity: string;
  unit: string;
  category: string;
  completed: boolean;
  version: number;
};

export function enqueueGroceryOp(queue: QueuedGroceryOp[], op: QueuedGroceryOp): QueuedGroceryOp[] {
  if (op.kind === 'toggle') {
    const existingIndex = queue.findIndex(entry => entry.kind === 'toggle' && entry.id === op.id);
    if (existingIndex >= 0) {
      const existing = queue[existingIndex] as QueuedGroceryToggle;
      const next = [...queue];
      next[existingIndex] = { ...op, version: existing.version };
      return next;
    }
  }
  return [...queue, op];
}

export function applyOfflineQueue(serverItems: QueueableGroceryItem[], queue: QueuedGroceryOp[]): QueueableGroceryItem[] {
  if (!queue.length) return serverItems;
  const items = serverItems.map(item => ({ ...item }));
  for (const op of queue) {
    if (op.kind === 'toggle') {
      const target = items.find(item => item.id === op.id);
      if (target) target.completed = op.completed;
    } else {
      items.push({
        id: `offline-${op.opId}`,
        name: op.name,
        quantity: op.quantity,
        unit: op.unit,
        category: op.category,
        completed: false,
        version: 0
      });
    }
  }
  return items;
}

export function parseOfflineQueue(raw: string | null): QueuedGroceryOp[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const valid: QueuedGroceryOp[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const value = entry as Record<string, unknown>;
      if (
        value.kind === 'add' &&
        typeof value.opId === 'string' &&
        typeof value.name === 'string' &&
        typeof value.quantity === 'string' &&
        typeof value.unit === 'string' &&
        typeof value.category === 'string'
      ) {
        valid.push({
          kind: 'add',
          opId: value.opId,
          name: value.name,
          quantity: value.quantity,
          unit: value.unit,
          category: value.category
        });
      } else if (
        value.kind === 'toggle' &&
        typeof value.opId === 'string' &&
        typeof value.id === 'string' &&
        typeof value.version === 'number' &&
        typeof value.name === 'string' &&
        typeof value.quantity === 'string' &&
        typeof value.unit === 'string' &&
        typeof value.category === 'string' &&
        typeof value.completed === 'boolean'
      ) {
        valid.push({
          kind: 'toggle',
          opId: value.opId,
          id: value.id,
          version: value.version,
          name: value.name,
          quantity: value.quantity,
          unit: value.unit,
          category: value.category,
          completed: value.completed
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function offlineQueueStorageKey(householdId: string): string {
  return `fleck-grocery-offline-queue:${householdId}`;
}
