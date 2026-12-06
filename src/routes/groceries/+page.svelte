<script lang="ts">
  import { enhance } from '$app/forms';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { onMount, untrack } from 'svelte';
  type SubmitFunction = NonNullable<Parameters<typeof enhance>[1]>;
  import Disclosure from '../calendar/Disclosure.svelte';
  import { groupGroceryItems, groupToBuyByCategory, type GroceryGroupName } from '../../lib/grocery/grouping';
  import { boughtClearBatch, sameGroceryName } from '../../lib/grocery/domain';
  import {
    classifyGroceryRefreshResponse,
    GROCERY_DATA_PATH,
    GROCERY_REFRESH_INTERVAL_MS,
    GROCERY_REFRESH_TIMEOUT_MS,
    groceryAddDraftExists,
    groceryDraftIsDirty,
    initialGroceryState,
    parseGroceryItems,
    resolveEditFormVersion,
    shouldApplyGroceryRefresh,
    type GroceryEditVersion
  } from '../../lib/grocery/live-update';
  import {
    applyOfflineQueue,
    enqueueGroceryOp,
    offlineQueueStorageKey,
    parseOfflineQueue,
    type QueuedGroceryOp
  } from '../../lib/grocery/offline-queue';
  import GroceryFields from './GroceryFields.svelte';
  import type { PageData } from './$types';
  type Input = { name: string; quantity: string; unit: string; category?: string };
  type Item = PageData['items'][number];
  type ClearFeedback = { ok: boolean; cleared?: number; changed?: boolean; message?: string };
  let { data, form }: { data: PageData; form: { message?: string; item?: Input; duplicate?: boolean; edit?: Input & { id: string; version: number; completed: boolean }; stapleError?: Input; clear?: ClearFeedback } | null } = $props();

  let ready = $state(false);
  let refreshFailed = $state(false);
  let authorizationLost = $state(false);
  let addDirty = $state(false);
  let addDraftName = $state<string | null>(null);
  let showDuplicateConfirm = $derived(Boolean(form?.duplicate && (addDraftName === null || sameGroceryName(addDraftName, form?.item?.name ?? ''))));
  const initial = untrack(() => initialGroceryState(data.items, form?.edit));
  let dirtyEdits = $state<string[]>([]);
  let openEdits = $state<string[]>(initial.openEdits);
  let removedWhileEditing = $state<string[]>(initial.removedWhileEditing);
  let autoPaused = $state(false);
  let manualNotice = $state('');
  let editRounds = $state<Record<string, number>>({});
  let pinnedGroups = $state<Record<string, GroceryGroupName>>(initial.pinnedGroups);
  let editSnapshots = $state<Record<string, GroceryEditVersion>>(initial.editSnapshots);
  let keepBoughtOpen = $state(false);
  let failedBoughtEdit = $derived(Boolean(form?.edit?.completed) || keepBoughtOpen);
  let recoveryOpen = $derived(Boolean(form?.edit && openEdits.includes(form.edit.id)));
  let editingPaused = $derived(addDirty || dirtyEdits.length > 0 || recoveryOpen);
  let items = $state<Item[]>(initial.items.map(item => ({ ...item, category: item.category ?? '' })));
  let offlineQueue = $state<QueuedGroceryOp[]>([]);
  let syncingOffline = $state(false);
  let offlineNotice = $state('');
  let displayedItems = $derived(applyOfflineQueue(items, offlineQueue));
  let groups = $derived(groupGroceryItems(displayedItems, pinnedGroups));
  let toBuyCategories = $derived(groupToBuyByCategory(groups.toBuy));
  let clearing = $derived(boughtClearBatch(groups.bought));
  let inFlight = false;
  let disposed = false;
  let request: AbortController | null = null;
  let dataVersion = 0;
  let serverItems = untrack(() => data.items);

  function draft(formElement: HTMLFormElement) {
    const values = new FormData(formElement);
    return {
      name: String(values.get('name') ?? ''),
      quantity: String(values.get('quantity') ?? ''),
      unit: String(values.get('unit') ?? ''),
      category: String(values.get('category') ?? '')
    };
  }

  function openEditIds(): string[] {
    const ids = [...openEdits];
    if (typeof document === 'undefined') return ids;
    document.querySelectorAll<HTMLFormElement>('form[data-grocery-edit]').forEach(formElement => {
      const id = formElement.dataset.groceryEdit;
      if (id && formElement.closest('details')?.open && !ids.includes(id)) ids.push(id);
    });
    return ids;
  }

  function addUnique(values: string[], value: string): string[] {
    return values.includes(value) ? values : [...values, value];
  }

  function groupOf(item: Item): GroceryGroupName {
    return item.completed ? 'bought' : 'toBuy';
  }

  function pinGroup(id: string, group: GroceryGroupName) {
    if (pinnedGroups[id]) return;
    pinnedGroups = { ...pinnedGroups, [id]: group };
  }

  function unpinGroup(id: string) {
    if (!(id in pinnedGroups)) return;
    const next = { ...pinnedGroups };
    delete next[id];
    pinnedGroups = next;
  }

  function snapshotEdit(id: string, source: GroceryEditVersion) {
    if (editSnapshots[id]) return;
    editSnapshots = { ...editSnapshots, [id]: { version: source.version, completed: source.completed } };
  }

  function clearEditSnapshot(id: string) {
    if (!(id in editSnapshots)) return;
    const next = { ...editSnapshots };
    delete next[id];
    editSnapshots = next;
  }

  function applyServerItems(next: Item[]) {
    const open = openEditIds();
    const removed = items.filter(item => !next.some(value => value.id === item.id) && open.includes(item.id)).map(item => item.id);
    if (removed.length) removedWhileEditing = [...removedWhileEditing, ...removed.filter(id => !removedWhileEditing.includes(id))];
    const retained = items.filter(item => !next.some(value => value.id === item.id) && (open.includes(item.id) || removedWhileEditing.includes(item.id)));
    const merged = [...next];
    for (const item of retained) {
      const oldIndex = items.findIndex(value => value.id === item.id);
      merged.splice(Math.min(oldIndex, merged.length), 0, item);
    }
    removedWhileEditing = removedWhileEditing.filter(id => !next.some(item => item.id === id) && retained.some(item => item.id === id));
    for (const id of Object.keys(pinnedGroups)) if (!merged.some(item => item.id === id)) unpinGroup(id);
    items = merged;
  }

  $effect(() => {
    if (authorizationLost) return;
    const next = data.items;
    if (next === serverItems) return;
    serverItems = next;
    dataVersion += 1;
    applyServerItems(next);
  });

  $effect(() => {
    const edit = form?.edit;
    if (!edit || authorizationLost) return;
    const missingFromServer = !data.items.some(item => item.id === edit.id);
    if (!missingFromServer) return;
    untrack(() => {
      if (!openEditIds().includes(edit.id)) return;
      pinGroup(edit.id, edit.completed ? 'bought' : 'toBuy');
      if (!removedWhileEditing.includes(edit.id)) removedWhileEditing = [...removedWhileEditing, edit.id];
      const draftItem: Item = { id: edit.id, name: edit.name, quantity: edit.quantity, unit: edit.unit, category: edit.category ?? '', completed: edit.completed, version: edit.version };
      if (items.some(item => item.id === edit.id)) {
        items = items.map(item => item.id === edit.id ? draftItem : item);
      } else {
        items = [...items, draftItem];
      }
    });
  });

  let lastForm = untrack(() => form);
  $effect(() => {
    if (form === lastForm) return;
    lastForm = form;
    const addForm = typeof document === 'undefined' ? null : document.querySelector<HTMLFormElement>('form[action="?/add"]');
    addDraftName = addForm ? draft(addForm).name : null;
  });

  function addFormChanged(event: Event) {
    const formElement = event.currentTarget as HTMLFormElement;
    const values = new FormData(formElement);
    const current = draft(formElement);
    addDraftName = current.name;
    addDirty = groceryAddDraftExists({ ...current, allowDuplicate: values.get('allowDuplicate') === 'yes' });
    manualNotice = '';
  }

  function editFormChanged(event: Event, item: Item) {
    const dirty = groceryDraftIsDirty(draft(event.currentTarget as HTMLFormElement), item);
    if (dirty) {
      snapshotEdit(item.id, form?.edit?.id === item.id ? form.edit : item);
    }
    dirtyEdits = dirty ? addUnique(dirtyEdits, item.id) : dirtyEdits.filter(id => id !== item.id);
    manualNotice = '';
  }

  function handleToggle(event: Event) {
    const target = event.target;
    if (!(target instanceof HTMLDetailsElement)) return;
    if (target.dataset.groceryGroup) return;
    const formElement = target.querySelector<HTMLFormElement>('form[data-grocery-edit]');
    const id = formElement?.dataset.groceryEdit ?? '';
    if (!id) return;
    if (target.open) {
      openEdits = addUnique(openEdits, id);
      const item = items.find(value => value.id === id);
      if (item) {
        pinGroup(id, groupOf(item));
        snapshotEdit(id, form?.edit?.id === id ? form.edit : item);
      }
      return;
    }
    const wasRemoved = removedWhileEditing.includes(id);
    openEdits = openEdits.filter(value => value !== id);
    dirtyEdits = dirtyEdits.filter(value => value !== id);
    removedWhileEditing = removedWhileEditing.filter(value => value !== id);
    clearEditSnapshot(id);
    // A failed edit still referenced by the form prop must not move to the other group,
    // because remounting its disclosure would force it open again.
    if (form?.edit?.id !== id) unpinGroup(id);
    if (wasRemoved) items = items.filter(item => item.id !== id);
    editRounds = { ...editRounds, [id]: (editRounds[id] ?? 0) + 1 };
    manualNotice = '';
  }

  function manualRefresh(event: MouseEvent) {
    if (!ready) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (authorizationLost) return;
    event.preventDefault();
    void runRefresh(true);
  }

  function toggleAutoPaused() {
    autoPaused = !autoPaused;
    manualNotice = '';
    if (!autoPaused && document.visibilityState === 'visible') void runRefresh();
  }

  function persistOfflineQueue(next: QueuedGroceryOp[]) {
    offlineQueue = next;
    if (typeof window === 'undefined') return;
    try {
      const key = offlineQueueStorageKey(data.householdId);
      if (next.length) window.localStorage.setItem(key, JSON.stringify(next));
      else window.localStorage.removeItem(key);
    } catch { /* Storage may be unavailable in private browsing. */ }
  }

  function clearOfflineQueue() {
    persistOfflineQueue([]);
    offlineNotice = '';
  }

  async function flushOfflineQueue() {
    if (disposed || authorizationLost || syncingOffline || !offlineQueue.length) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    syncingOffline = true;
    let conflicts = 0;
    try {
      while (offlineQueue.length && !disposed && !authorizationLost) {
        const op = offlineQueue[0];
        const target = op.kind === 'add' ? '/groceries?/add' : '/groceries?/change';
        const body = new URLSearchParams(
          op.kind === 'add'
            ? { name: op.name, quantity: op.quantity, unit: op.unit, category: op.category }
            : { id: op.id, version: String(op.version), name: op.name, quantity: op.quantity, unit: op.unit, category: op.category, completed: op.completed ? 'yes' : 'no' }
        );
        let response: Response;
        try {
          response = await fetch(target, {
            method: 'POST',
            headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded', 'x-sveltekit-action': 'true' },
            body
          });
        } catch {
          // Network dropped mid-sync; keep remaining ops queued.
          return;
        }
        if (response.status === 401) { clearOfflineQueue(); await endSession(); return; }
        if (response.status === 403) { clearOfflineQueue(); loseAccess(); return; }
        if (response.status >= 500) return;
        let resultType = '';
        try {
          const payload = (await response.json()) as { type?: string };
          resultType = payload.type ?? '';
        } catch { /* ignore */ }
        if (resultType === 'failure' || response.status === 400 || response.status === 409) {
          conflicts += 1;
        }
        persistOfflineQueue(offlineQueue.slice(1));
      }
      offlineNotice = conflicts > 0
        ? 'Offline changes synced. Some items conflicted with newer updates and were skipped.'
        : 'Offline changes synced.';
      await runRefresh(false);
    } finally {
      syncingOffline = false;
    }
  }

  async function endSession() {
    if (disposed || authorizationLost) return;
    clearOfflineQueue();
    authorizationLost = true;
    refreshFailed = false;
    await goto(resolve('/sign-in'));
  }

  function loseAccess() {
    clearOfflineQueue();
    authorizationLost = true;
    refreshFailed = false;
    manualNotice = '';
    items = [];
    removedWhileEditing = [];
    dirtyEdits = [];
    openEdits = [];
    pinnedGroups = {};
    editSnapshots = {};
  }

  async function runRefresh(manual = false) {
    if (disposed || authorizationLost) return;
    if (editingPaused) {
      if (manual) manualNotice = 'Finish or clear your changes before refreshing.';
      return;
    }
    if (!navigator.onLine) {
      refreshFailed = true;
      if (manual) manualNotice = 'You appear to be offline. The list will update when the connection returns.';
      return;
    }
    if (inFlight) return;
    inFlight = true;
    if (manual) manualNotice = '';
    const version = dataVersion;
    const controller = new AbortController();
    request = controller;
    const timeout = window.setTimeout(() => controller.abort(), GROCERY_REFRESH_TIMEOUT_MS);
    const canApply = () => shouldApplyGroceryRefresh({
      disposed,
      authorizationLost,
      startedVersion: version,
      currentVersion: dataVersion
    });
    try {
      const response = await fetch(GROCERY_DATA_PATH, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal: controller.signal
      });
      if (!canApply()) return;
      const status = classifyGroceryRefreshResponse(response.status, response.headers.get('content-type'), response.redirected, response.url);
      if (status === 'unauthenticated') { await endSession(); return; }
      if (status === 'forbidden') { loseAccess(); return; }
      if (status === 'transient') { refreshFailed = true; return; }
      const next = parseGroceryItems(await response.json());
      if (!canApply()) return;
      if (!next) { refreshFailed = true; return; }
      applyServerItems(next.map(item => ({ ...item, category: item.category ?? '' })));
      refreshFailed = false;
      manualNotice = '';
    } catch {
      if (canApply()) refreshFailed = true;
    } finally {
      window.clearTimeout(timeout);
      if (request === controller) request = null;
      inFlight = false;
    }
  }

  onMount(() => {
    ready = true;
    disposed = false;
    const failedForm = form;
    if (failedForm?.item || failedForm?.duplicate) {
      addDirty = groceryAddDraftExists({
        ...(failedForm.item ?? { name: '', quantity: '', unit: '', category: '' }),
        allowDuplicate: Boolean(failedForm.duplicate)
      });
    }
    const addForm = document.querySelector<HTMLFormElement>('form[action="?/add"]');
    if (addForm) {
      const current = draft(addForm);
      addDraftName = current.name;
      const addValues = new FormData(addForm);
      if (groceryAddDraftExists({ ...current, allowDuplicate: addValues.get('allowDuplicate') === 'yes' })) {
        addDirty = true;
      }
    }
    if (failedForm?.edit) {
      const saved = data.items.find(item => item.id === failedForm.edit?.id);
      if (saved && groceryDraftIsDirty(failedForm.edit, saved)) dirtyEdits = [saved.id];
      openEdits = addUnique(openEdits, failedForm.edit.id);
      pinGroup(failedForm.edit.id, failedForm.edit.completed ? 'bought' : 'toBuy');
      snapshotEdit(failedForm.edit.id, failedForm.edit);
    }
    document.querySelectorAll<HTMLFormElement>('form[data-grocery-edit]').forEach(formElement => {
      const id = formElement.dataset.groceryEdit;
      if (!id) return;
      const item = items.find(value => value.id === id);
      if (!item) return;
      if (groceryDraftIsDirty(draft(formElement), item)) {
        dirtyEdits = addUnique(dirtyEdits, id);
        openEdits = addUnique(openEdits, id);
        pinGroup(id, groupOf(item));
        snapshotEdit(id, failedForm?.edit?.id === id ? failedForm.edit : item);
      }
    });
    for (const id of openEditIds()) {
      openEdits = addUnique(openEdits, id);
      const item = items.find(value => value.id === id);
      if (item) {
        pinGroup(id, groupOf(item));
        snapshotEdit(id, failedForm?.edit?.id === id ? failedForm.edit : item);
      }
    }

    try {
      const stored = parseOfflineQueue(window.localStorage.getItem(offlineQueueStorageKey(data.householdId)));
      if (stored.length) {
        offlineQueue = stored;
        if (navigator.onLine) void flushOfflineQueue();
      }
    } catch { /* ignore */ }

    const tick = () => {
      if (document.visibilityState !== 'visible' || autoPaused) return;
      void runRefresh();
    };
    const onVisibility = () => { if (document.visibilityState === 'visible') tick(); };
    const onOffline = () => { if (!disposed && !authorizationLost) refreshFailed = true; };
    const onOnline = () => {
      if (disposed || authorizationLost) return;
      if (offlineQueue.length) void flushOfflineQueue();
      else if (!autoPaused && document.visibilityState === 'visible') void runRefresh();
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('toggle', handleToggle, true);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    const timer = window.setInterval(tick, GROCERY_REFRESH_INTERVAL_MS);
    return () => {
      disposed = true;
      request?.abort();
      request = null;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('toggle', handleToggle, true);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  });

  const enhanceAdd: SubmitFunction = ({ formElement, formData, cancel }) => {
    const name = String(formData.get('name') ?? '').trim();
    const quantity = String(formData.get('quantity') ?? '').trim();
    const unit = String(formData.get('unit') ?? '').trim();
    const category = String(formData.get('category') ?? '').trim();
    const queueOfflineAdd = () => {
      if (!name) return;
      persistOfflineQueue(enqueueGroceryOp(offlineQueue, {
        kind: 'add',
        opId: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()),
        name,
        quantity,
        unit,
        category
      }));
      formElement.reset();
      addDirty = false;
      addDraftName = null;
      offlineNotice = '';
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      cancel();
      queueOfflineAdd();
      return;
    }
    return async ({ result, update }) => {
      if (result.type === 'error') {
        queueOfflineAdd();
        return;
      }
      if (result.type === 'redirect' || result.type === 'success') {
        formElement.reset();
        addDirty = false;
        addDraftName = null;
        manualNotice = '';
        await update({ invalidateAll: true });
        return;
      }
      await update({ reset: false, invalidateAll: true });
    };
  };

  const enhanceToggle: SubmitFunction = ({ formData, cancel }) => {
    const id = String(formData.get('id') ?? '');
    const version = Number(formData.get('version'));
    const name = String(formData.get('name') ?? '');
    const quantity = String(formData.get('quantity') ?? '');
    const unit = String(formData.get('unit') ?? '');
    const category = String(formData.get('category') ?? '');
    const completed = formData.get('completed') === 'yes';
    const queueOfflineToggle = () => {
      persistOfflineQueue(enqueueGroceryOp(offlineQueue, {
        kind: 'toggle',
        opId: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now()),
        id,
        version,
        name,
        quantity,
        unit,
        category,
        completed
      }));
      offlineNotice = '';
    };
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      cancel();
      queueOfflineToggle();
      return;
    }
    return async ({ result, update }) => {
      if (result.type === 'error') {
        queueOfflineToggle();
        return;
      }
      if (result.type === 'redirect' || result.type === 'success') {
        manualNotice = '';
        await update({ invalidateAll: true });
        return;
      }
      await update({ reset: false, invalidateAll: true });
    };
  };

  const enhanceStaple: SubmitFunction = ({ formElement }) => async ({ result, update }) => {
    if (result.type === 'redirect' || result.type === 'success') {
      formElement.reset();
      await update({ invalidateAll: true });
      return;
    }
    await update({ reset: false, invalidateAll: true });
  };

  function enhanceEdit(id: string): SubmitFunction {
    return ({ formElement }) => async ({ result, update }) => {
      if (result.type === 'redirect' || result.type === 'success') {
        if (form?.edit?.completed) keepBoughtOpen = true;
        formElement.closest('details')?.removeAttribute('open');
        openEdits = openEdits.filter(value => value !== id);
        dirtyEdits = dirtyEdits.filter(value => value !== id);
        removedWhileEditing = removedWhileEditing.filter(value => value !== id);
        clearEditSnapshot(id);
        unpinGroup(id);
        editRounds = { ...editRounds, [id]: (editRounds[id] ?? 0) + 1 };
        manualNotice = '';
        await update({ invalidateAll: true });
        return;
      }
      await update({ reset: false, invalidateAll: true });
    };
  }

  function enhanceRemove(id: string): SubmitFunction {
    return () => async ({ result, update }) => {
      if (result.type === 'redirect' || result.type === 'success') {
        openEdits = openEdits.filter(value => value !== id);
        dirtyEdits = dirtyEdits.filter(value => value !== id);
        removedWhileEditing = removedWhileEditing.filter(value => value !== id);
        clearEditSnapshot(id);
        unpinGroup(id);
        manualNotice = '';
        await update({ invalidateAll: true });
        return;
      }
      await update({ reset: false, invalidateAll: true });
    };
  }
</script>
{#snippet groceryItem(item: Item)}
  {@const isOfflinePending = item.id.startsWith('offline-')}
  <article class="px-4 py-3">
    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <div class="flex min-w-0 flex-1 items-center gap-3">
        {#if !isOfflinePending}
          <form method="POST" action="?/change" use:enhance={enhanceToggle} class="shrink-0">
            <input type="hidden" name="id" value={item.id} /><input type="hidden" name="version" value={item.version} />
            <input type="hidden" name="name" value={item.name} /><input type="hidden" name="quantity" value={item.quantity} /><input type="hidden" name="unit" value={item.unit} /><input type="hidden" name="category" value={item.category} />
            <input type="hidden" name="completed" value={item.completed ? 'no' : 'yes'} />
            <button class={item.completed ? 'min-h-10 rounded-xl border border-teal-700 px-3 py-1.5 text-sm font-semibold text-teal-800' : 'min-h-10 rounded-xl bg-teal-700 px-3 py-1.5 text-sm font-bold text-white'}>{item.completed ? 'Mark to buy' : 'Mark bought'}</button>
          </form>
        {:else}
          <span class="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-950">Queued offline</span>
        {/if}
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h3 class={item.completed ? 'text-base font-semibold text-stone-500 line-through' : 'text-base font-semibold text-stone-900'}>{item.name}</h3>
            {#if item.quantity || item.unit}<p class="text-sm text-stone-600">{item.quantity} {item.unit}</p>{/if}
            {#if item.category && item.completed}<span class="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{item.category}</span>{/if}
          </div>
          <p class="sr-only">{item.completed ? 'Bought' : 'To buy'}</p>
        </div>
      </div>
      {#if !isOfflinePending}
        <div class="flex items-center gap-2 text-sm">
          <form method="POST" action="?/remove" use:enhance={enhanceRemove(item.id)}><input type="hidden" name="id" value={item.id} /><input type="hidden" name="version" value={item.version} /><button class="min-h-10 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:border-rose-700 hover:text-rose-800">Remove item</button></form>
        </div>
      {/if}
    </div>
    {#if removedWhileEditing.includes(item.id)}<p role="status" class="mt-2 rounded-xl bg-amber-50 p-3 text-sm">This item was removed in another session. Your unsaved changes are kept here, but saving will be rejected.</p>{/if}
    {#if !isOfflinePending}
      <Disclosure class="mt-2" expanded={form?.edit?.id === item.id}><summary class="cursor-pointer py-1 text-xs font-semibold text-teal-800">Edit item</summary>
        {@const editState = resolveEditFormVersion(form?.edit, editSnapshots[item.id], item)}
        <form method="POST" action="?/change" use:enhance={enhanceEdit(item.id)} aria-label={`Edit ${item.name}`} data-grocery-edit={item.id} oninput={(event) => editFormChanged(event, item)} onchange={(event) => editFormChanged(event, item)} class="mt-2 grid gap-3 rounded-xl bg-stone-50 p-3">
          <input type="hidden" name="id" value={item.id} /><input type="hidden" name="version" value={editState.version} /><input type="hidden" name="completed" value={editState.completed ? 'yes' : 'no'} />
          {#key editRounds[item.id] ?? 0}
            <GroceryFields initial={form?.edit?.id === item.id ? form.edit : item} />
          {/key}
          <button class="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white">Save item</button>
        </form>
      </Disclosure>
    {/if}
  </article>
{/snippet}
{#snippet boughtPanel()}
  <summary class="cursor-pointer p-4 text-xl font-bold"><span id="bought-heading">Bought</span> <span class="ml-1 rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-800">{groups.bought.length}</span></summary>
  <div class="px-4 pb-4">
    {#if groups.bought.length}
      <p class="text-sm text-stone-700">Bought items stay here until a parent clears them.</p>
      <div class="mt-3 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">{#each groups.bought as item (item.id)}{@render groceryItem(item)}{/each}</div>
      {#if data.role === 'parent'}
        <details class="mt-4 rounded-xl border border-stone-200 p-4">
          <summary class="cursor-pointer font-bold">Clear bought items…</summary>
          <form method="POST" action="?/clearBought" aria-label="Clear bought items" class="mt-3 grid gap-3">
            <p class="text-sm text-stone-700">This permanently removes {clearing.remaining ? `the first ${clearing.batch.length} of ${groups.bought.length}` : `these ${clearing.batch.length}`} bought {clearing.batch.length === 1 ? 'record' : 'records'} from the active list. It is not a hide or archive, and there is no undo.</p>
            {#if clearing.remaining}<p class="text-sm text-stone-700">{clearing.remaining} more {clearing.remaining === 1 ? 'item stays' : 'items stay'} bought. Clear again afterwards to remove {clearing.remaining === 1 ? 'it' : 'them'}.</p>{/if}
            {#each clearing.batch as item (item.id)}
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="version" value={item.version} />
            {/each}
            <button class="rounded-xl bg-teal-700 px-4 py-3 font-bold text-white">Clear {clearing.batch.length} bought {clearing.batch.length === 1 ? 'item' : 'items'}</button>
          </form>
        </details>
      {/if}
    {:else}
      <p class="text-stone-700">No bought items right now.</p>
    {/if}
  </div>
{/snippet}
<svelte:head><title>Groceries · Fleck Home Hub</title></svelte:head>
<main class="mx-auto max-w-3xl px-5 py-8 text-stone-900">
  <a href={resolve('/dashboard')} class="text-teal-700">Back to home</a>
  <h1 class="mt-4 text-3xl font-bold">Grocery list</h1>
  <p class="mt-1 text-stone-700">A shared list for your household.</p>
  <p class="mt-1 text-sm"><a href={resolve('/groceries/bulk')} class="text-teal-700 underline">Paste several items at once</a></p>
  <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
    {#if ready}<p role="status" class="text-stone-700">{authorizationLost ? 'You no longer have access to this grocery list.' : editingPaused ? 'Updates paused while you edit.' : autoPaused ? 'Automatic updates paused.' : refreshFailed ? 'Unable to refresh right now. Showing the last list and retrying automatically.' : 'Live updates on.'}</p>{/if}
    <a href={resolve('/groceries')} data-sveltekit-reload onclick={manualRefresh} class="rounded-lg px-2 py-2 text-teal-700 underline">Refresh list</a>
    {#if ready}<button type="button" onclick={toggleAutoPaused} class="rounded-lg px-2 py-2 text-teal-700 underline">{autoPaused ? 'Resume automatic updates' : 'Pause automatic updates'}</button>{/if}
  </div>
  {#if manualNotice}<p role="status" class="mt-2 rounded-xl bg-amber-50 p-3 text-sm">{manualNotice}</p>{/if}
  {#if offlineQueue.length}
    <div role="status" class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
      <p>Saved offline ({offlineQueue.length} pending). Will sync automatically when back online.</p>
      <button type="button" disabled={syncingOffline} onclick={() => void flushOfflineQueue()} class="rounded-lg border border-amber-800 px-3 py-1 font-semibold text-amber-950 disabled:opacity-50">{syncingOffline ? 'Syncing…' : 'Sync now'}</button>
    </div>
  {:else if offlineNotice}
    <p role="status" class="mt-3 rounded-xl bg-teal-50 p-3 text-sm text-teal-900">{offlineNotice}</p>
  {/if}
  {#if data.summary}<p role="status" class="mt-4 rounded-xl bg-teal-50 p-4">Added {data.summary.added} {data.summary.added === 1 ? 'item' : 'items'} and skipped {data.summary.skipped}.</p>{/if}
  {#if form?.message}<p role="status" class="mt-4 rounded-xl bg-teal-50 p-4">{form.message}</p>{/if}
  {#if data.cleared !== null}<p role="status" class="mt-4 rounded-xl bg-teal-50 p-4">Cleared {data.cleared} bought {data.cleared === 1 ? 'item' : 'items'}. The rest of the list is unchanged.</p>{/if}
  {#if form?.clear && !form.clear.ok}<p role="alert" class="mt-4 rounded-xl bg-amber-50 p-4">{form.clear.message}</p>{/if}
  <form method="POST" action="?/add" use:enhance={enhanceAdd} aria-label="Add grocery item" oninput={addFormChanged} onchange={addFormChanged} class="mt-5 grid gap-3 rounded-2xl bg-white p-4 shadow-sm">
    <GroceryFields initial={form?.item ?? { name: '', quantity: '', unit: '', category: '' }} />
    {#if showDuplicateConfirm}<label class="flex items-center gap-2"><input type="checkbox" name="allowDuplicate" value="yes" /> Add another anyway</label>{/if}
    <button class="rounded-xl bg-teal-700 px-4 py-2.5 font-bold text-white">Add item</button>
  </form>
  <Disclosure class="mt-5 rounded-2xl bg-white p-4 shadow-sm" expanded={Boolean(form?.stapleError)}>
    <summary class="cursor-pointer font-bold">Pantry staples <span class="ml-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">{data.staples.length}</span></summary>
    <div class="mt-3 space-y-4">
      {#if data.staples.length}
        <ul class="divide-y divide-stone-200 rounded-xl border border-stone-200">
          {#each data.staples as staple (staple.id)}
            {@const onList = groups.toBuy.some(item => sameGroceryName(item.name, staple.name))}
            <li class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
              <div>
                <span class="font-semibold">{staple.name}</span>
                {#if staple.quantity || staple.unit}<span class="ml-1.5 text-stone-600">{staple.quantity} {staple.unit}</span>{/if}
                {#if staple.category}<span class="ml-1.5 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{staple.category}</span>{/if}
              </div>
              <div class="flex items-center gap-2">
                {#if onList}
                  <span class="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-900">On list</span>
                {:else}
                  <form method="POST" action="?/add" use:enhance={enhanceAdd}>
                    <input type="hidden" name="name" value={staple.name} />
                    <input type="hidden" name="quantity" value={staple.quantity} />
                    <input type="hidden" name="unit" value={staple.unit} />
                    <input type="hidden" name="category" value={staple.category} />
                    <button class="min-h-9 rounded-lg bg-teal-700 px-3 py-1 text-xs font-bold text-white">Add {staple.name}</button>
                  </form>
                {/if}
                <form method="POST" action="?/removeStaple" use:enhance={enhanceStaple}>
                  <input type="hidden" name="id" value={staple.id} />
                  <button class="min-h-9 rounded-lg border border-stone-300 px-2.5 py-1 text-xs text-stone-700" aria-label={`Remove staple ${staple.name}`}>Remove</button>
                </form>
              </div>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="text-sm text-stone-600">Save frequently bought items here to tap them back onto your list in one click.</p>
      {/if}
      <form method="POST" action="?/addStaple" use:enhance={enhanceStaple} aria-label="Save a pantry staple" class="grid gap-3 rounded-xl bg-stone-50 p-3">
        <p class="text-sm font-semibold">Save a new staple</p>
        <GroceryFields initial={form?.stapleError ?? { name: '', quantity: '', unit: '', category: '' }} />
        <button class="rounded-xl border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-800">Save staple</button>
      </form>
    </div>
  </Disclosure>
  <section aria-labelledby="to-buy-heading" class="mt-6">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="to-buy-heading" class="text-2xl font-bold">To buy</h2>
      <p class="rounded-full bg-teal-50 px-3 py-1 text-sm font-bold text-teal-900">{groups.toBuy.length} {groups.toBuy.length === 1 ? 'item' : 'items'} to buy</p>
    </div>
    {#if groups.toBuy.length}
      <div class="mt-3 space-y-4">
        {#each toBuyCategories as aisle (aisle.category || 'all')}
          <div>
            {#if aisle.label}
              <h3 class="mb-2 text-sm font-bold uppercase tracking-wide text-teal-900">{aisle.label} <span class="font-normal text-stone-600">({aisle.items.length})</span></h3>
            {/if}
            <div class="divide-y divide-stone-200 rounded-2xl bg-white shadow-sm">
              {#each aisle.items as item (item.id)}{@render groceryItem(item)}{/each}
            </div>
          </div>
        {/each}
      </div>
    {:else}
      <p class="mt-4 rounded-2xl bg-white p-5 text-stone-700">Nothing left to buy.</p>
    {/if}
  </section>
  <section aria-labelledby="bought-heading" class="mt-6">
    {#if failedBoughtEdit}
      <details open data-grocery-group="bought" class="rounded-2xl bg-white shadow-sm">{@render boughtPanel()}</details>
    {:else}
      <details data-grocery-group="bought" class="rounded-2xl bg-white shadow-sm">{@render boughtPanel()}</details>
    {/if}
  </section>
</main>
