import { makeId } from "./runway"
import type { Item, LedgerEvent } from "./types"

/**
 * Pure ledger operations.
 *
 * These are deliberately framework-free: every function takes state in and
 * returns new state out, so the whole write path is testable without React,
 * MMKV, or a native runtime. `RunoutContext` is just a thin binding layer.
 */
export interface LedgerState {
  items: Item[]
  events: LedgerEvent[]
}

export const emptyLedger: LedgerState = { items: [], events: [] }

export interface NewItemInput {
  name: string
  emoji: string
  categoryId: Item["categoryId"]
  unit: string
  packSize: number
  /** units on hand right now — becomes a `baseline` event */
  startingStock: number
  lowRunwayDays: number
  note?: string
  at?: number
}

export interface AddedItem {
  state: LedgerState
  item: Item
}

/**
 * Creates an item and seeds it with a baseline. The baseline is what lets the
 * very first runway projection work before any usage history exists.
 */
export function addItem(state: LedgerState, input: NewItemInput): AddedItem {
  const at = input.at ?? Date.now()
  const item: Item = {
    id: makeId(),
    name: input.name.trim(),
    emoji: input.emoji,
    categoryId: input.categoryId,
    unit: input.unit.trim() || "units",
    packSize: Math.max(1, input.packSize),
    lowRunwayDays: Math.max(1, input.lowRunwayDays),
    createdAt: at,
    note: input.note?.trim() ? input.note.trim() : undefined,
  }

  const baseline: LedgerEvent = {
    id: makeId(),
    itemId: item.id,
    at,
    kind: "baseline",
    amount: Math.max(0, input.startingStock),
  }

  return {
    state: { items: [...state.items, item], events: [...state.events, baseline] },
    item,
  }
}

export function refill(
  state: LedgerState,
  itemId: string,
  amount: number,
  at?: number,
): LedgerState {
  return {
    ...state,
    events: [
      ...state.events,
      { id: makeId(), itemId, at: at ?? Date.now(), kind: "refill", amount: Math.max(0, amount) },
    ],
  }
}

export function recordUse(
  state: LedgerState,
  itemId: string,
  amount = 1,
  at?: number,
): LedgerState {
  return {
    ...state,
    events: [
      ...state.events,
      { id: makeId(), itemId, at: at ?? Date.now(), kind: "use", amount: Math.max(0, amount) },
    ],
  }
}

/**
 * Sets stock to an exact number by appending a forced baseline. We never rewrite
 * history — a corrected count is an event like any other, so undo still works
 * and the audit trail stays honest.
 *
 * `forceStock` is what makes this a *statement about now* rather than a ledger
 * entry: it outranks uses that landed after it, because the user is reporting the
 * count they can physically see. It deliberately does not clear usage history.
 */
export function setStock(
  state: LedgerState,
  itemId: string,
  amount: number,
  at?: number,
): LedgerState {
  return {
    ...state,
    events: [
      ...state.events,
      {
        id: makeId(),
        itemId,
        at: at ?? Date.now(),
        kind: "baseline",
        amount: Math.max(0, amount),
        forceStock: true,
      },
    ],
  }
}

/**
 * Removes the most recent event of a kind for an item. This is what powers
 * "I didn't actually use one" — the ledger keeps its shape, the last entry leaves.
 */
export function undoLast(
  state: LedgerState,
  itemId: string,
  kind: LedgerEvent["kind"],
): LedgerState {
  const events = [...state.events].reverse()
  const index = events.findIndex((e) => e.itemId === itemId && e.kind === kind)
  if (index === -1) return state
  const target = events[index]
  return {
    ...state,
    events: state.events.filter((e) => e.id !== target.id),
  }
}

export function removeEvent(state: LedgerState, eventId: string): LedgerState {
  return { ...state, events: state.events.filter((e) => e.id !== eventId) }
}

export function updateItem(
  state: LedgerState,
  itemId: string,
  patch: Partial<Omit<Item, "id" | "createdAt">>,
): LedgerState {
  return {
    ...state,
    items: state.items.map((i) => (i.id === itemId ? { ...i, ...patch } : i)),
  }
}

/** Archives an item and its events together — nothing is orphaned. */
export function deleteItem(state: LedgerState, itemId: string): LedgerState {
  return {
    items: state.items.filter((i) => i.id !== itemId),
    events: state.events.filter((e) => e.itemId !== itemId),
  }
}

export function archiveItem(state: LedgerState, itemId: string): LedgerState {
  return updateItem(state, itemId, { archivedAt: Date.now() })
}

export function restoreItem(state: LedgerState, itemId: string): LedgerState {
  return updateItem(state, itemId, { archivedAt: undefined })
}

/** Wipes every event of an item except its opening baseline. */
export function resetHistory(state: LedgerState, itemId: string): LedgerState {
  const item = state.items.find((i) => i.id === itemId)
  if (!item) return state
  const opening = state.events
    .filter((e) => e.itemId === itemId && e.kind === "baseline")
    .sort((a, b) => a.at - b.at)[0]

  const kept = opening
    ? [opening]
    : [{ id: makeId(), itemId, at: item.createdAt, kind: "baseline" as const, amount: 0 }]

  return { ...state, events: [...state.events.filter((e) => e.itemId !== itemId), ...kept] }
}
