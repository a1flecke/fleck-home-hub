export const GROCERY_REFRESH_INTERVAL_MS = 25_000;
export const GROCERY_REFRESH_TIMEOUT_MS = 8_000;
export const GROCERY_DATA_PATH = '/groceries/data';

export type GroceryDraft = { name: string; quantity: string; unit: string; category?: string };

export type GroceryLiveItem = GroceryDraft & {
  id: string;
  completed: boolean;
  version: number;
};

export type GroceryRefreshStatus = 'ok' | 'transient' | 'unauthenticated' | 'forbidden';

export function groceryDraftIsDirty(draft: GroceryDraft, saved: GroceryDraft): boolean {
  return draft.name !== saved.name || draft.quantity !== saved.quantity || draft.unit !== saved.unit || (draft.category ?? '') !== (saved.category ?? '');
}

export function groceryAddDraftExists(draft: GroceryDraft & { allowDuplicate: boolean }): boolean {
  return draft.name !== '' || draft.quantity !== '' || draft.unit !== '' || (draft.category ?? '') !== '' || draft.allowDuplicate;
}

/**
 * Classifies a refresh response before any body is parsed. A followed sign-in
 * redirect is HTML, not grocery JSON, so it must end the session rather than
 * look like a successful update.
 */
export function classifyGroceryRefreshResponse(status: number, contentType: string | null, redirected: boolean, url: string): GroceryRefreshStatus {
  if (status === 401) return 'unauthenticated';
  if (status === 403) return 'forbidden';
  if (status < 200 || status >= 300) return 'transient';
  if (!contentType?.toLowerCase().includes('application/json')) {
    return redirected || url.includes('/sign-in') ? 'unauthenticated' : 'transient';
  }
  return 'ok';
}

export type GroceryEditVersion = {
  version: number;
  completed: boolean;
};

export function resolveEditFormVersion(
  formEdit: (GroceryEditVersion & { id: string }) | undefined,
  snapshot: GroceryEditVersion | undefined,
  item: GroceryEditVersion & { id: string }
): GroceryEditVersion {
  if (formEdit?.id === item.id) return { version: formEdit.version, completed: formEdit.completed };
  if (snapshot) return { version: snapshot.version, completed: snapshot.completed };
  return { version: item.version, completed: item.completed };
}

export function initialGroceryState(
  serverItems: GroceryLiveItem[],
  formEdit: GroceryLiveItem | undefined
): {
  items: GroceryLiveItem[];
  openEdits: string[];
  removedWhileEditing: string[];
  pinnedGroups: Record<string, 'toBuy' | 'bought'>;
  editSnapshots: Record<string, GroceryEditVersion>;
} {
  if (!formEdit) {
    return { items: serverItems, openEdits: [], removedWhileEditing: [], pinnedGroups: {}, editSnapshots: {} };
  }
  const missing = !serverItems.some(item => item.id === formEdit.id);
  const items = missing
    ? [...serverItems, { id: formEdit.id, name: formEdit.name, quantity: formEdit.quantity, unit: formEdit.unit, ...(formEdit.category !== undefined ? { category: formEdit.category } : {}), completed: formEdit.completed, version: formEdit.version }]
    : serverItems;
  return {
    items,
    openEdits: [formEdit.id],
    removedWhileEditing: missing ? [formEdit.id] : [],
    pinnedGroups: { [formEdit.id]: formEdit.completed ? 'bought' : 'toBuy' },
    editSnapshots: { [formEdit.id]: { version: formEdit.version, completed: formEdit.completed } }
  };
}

export function shouldApplyGroceryRefresh(state: {
  disposed: boolean;
  authorizationLost: boolean;
  startedVersion: number;
  currentVersion: number;
}): boolean {
  return !state.disposed && !state.authorizationLost && state.startedVersion === state.currentVersion;
}

/** Rejects a malformed payload instead of replacing the displayed list with it. */
export function parseGroceryItems(payload: unknown): GroceryLiveItem[] | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;
  const items = (payload as { items?: unknown }).items;
  if (!Array.isArray(items)) return null;
  const parsed: GroceryLiveItem[] = [];
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const value = item as Record<string, unknown>;
    if (typeof value.id !== 'string' || typeof value.name !== 'string' || typeof value.quantity !== 'string' ||
        typeof value.unit !== 'string' || typeof value.completed !== 'boolean' || typeof value.version !== 'number') return null;
    if (value.category !== undefined && typeof value.category !== 'string') return null;
    parsed.push({
      id: value.id,
      name: value.name,
      quantity: value.quantity,
      unit: value.unit,
      ...(typeof value.category === 'string' ? { category: value.category } : {}),
      completed: value.completed,
      version: value.version
    });
  }
  return parsed;
}
