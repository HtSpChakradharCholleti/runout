import { makeId } from "./runway"
import type {
  ConsumptionRoutine,
  Item,
  LedgerEvent,
  RoutineOccurrence,
  RoutineOccurrenceStatus,
} from "./types"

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
  routines: ConsumptionRoutine[]
  occurrences: RoutineOccurrence[]
}

export const emptyLedger: LedgerState = { items: [], events: [], routines: [], occurrences: [] }

export interface NewItemInput {
  name: string
  emoji: string
  categoryId: Item["categoryId"]
  unit: string
  packSize?: number
  /** optional predefined units on hand right now — becomes a `baseline` event */
  startingStock?: number
  trackingMode?: "inventory" | "consumption"
  lowRunwayDays?: number
  note?: string
  at?: number
}

export interface AddedItem {
  state: LedgerState
  item: Item
}

export interface NewRoutineInput {
  itemId: string
  frequency: ConsumptionRoutine["frequency"]
  hour: number
  minute: number
  quantity: number
  remindersEnabled?: boolean
  enabled?: boolean
  at?: number
}

/**
 * Creates an item. Predefined quantities (`startingStock` / `packSize`) are
 * optional: when provided (or when `trackingMode` is `"inventory"`), a baseline
 * event is emitted so stock and run-out dates can be projected.
 */
export function addItem(state: LedgerState, input: NewItemInput): AddedItem {
  const at = input.at ?? Date.now()
  const trackingMode =
    input.trackingMode ?? (input.startingStock !== undefined ? "inventory" : "consumption")
  const item: Item = {
    id: makeId(),
    name: input.name.trim(),
    emoji: input.emoji,
    categoryId: input.categoryId,
    unit: input.unit.trim() || "units",
    packSize: trackingMode === "consumption" ? 0 : Math.max(1, input.packSize ?? 1),
    trackingMode,
    lowRunwayDays: Math.max(1, input.lowRunwayDays ?? 5),
    createdAt: at,
    note: input.note?.trim() ? input.note.trim() : undefined,
  }

  const baseline =
    trackingMode === "inventory"
      ? {
          id: makeId(),
          itemId: item.id,
          at,
          kind: "baseline" as const,
          amount: Math.max(0, input.startingStock ?? 0),
        }
      : undefined

  return {
    state: {
      ...state,
      items: [...state.items, item],
      events: baseline ? [...state.events, baseline] : state.events,
    },
    item,
  }
}

export function refill(
  state: LedgerState,
  itemId: string,
  amount: number,
  at?: number,
): LedgerState {
  const item = state.items.find((candidate) => candidate.id === itemId)
  if (!item) return state
  const timestamp = at ?? Date.now()
  const safeAmount = Math.max(0, amount)
  const hasBaseline = state.events.some((e) => e.itemId === itemId && e.kind === "baseline")
  const nextItems =
    item.trackingMode === "consumption"
      ? state.items.map((candidate) =>
          candidate.id === itemId
            ? {
                ...candidate,
                trackingMode: "inventory" as const,
                packSize: Math.max(1, candidate.packSize || Math.ceil(safeAmount) || 1),
              }
            : candidate,
        )
      : state.items
  const openingBaseline: LedgerEvent[] = hasBaseline
    ? []
    : [{ id: makeId(), itemId, at: timestamp - 1, kind: "baseline", amount: 0 }]

  return {
    ...state,
    items: nextItems,
    events: [
      ...state.events,
      ...openingBaseline,
      { id: makeId(), itemId, at: timestamp, kind: "refill", amount: safeAmount },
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

export function addRoutine(
  state: LedgerState,
  input: NewRoutineInput,
): { state: LedgerState; routine: ConsumptionRoutine } {
  const at = input.at ?? Date.now()
  const routine: ConsumptionRoutine = {
    id: makeId(),
    itemId: input.itemId,
    frequency: input.frequency,
    hour: Math.min(23, Math.max(0, Math.round(input.hour))),
    minute: Math.min(59, Math.max(0, Math.round(input.minute))),
    quantity: Math.max(0.01, input.quantity),
    remindersEnabled: input.remindersEnabled ?? true,
    enabled: input.enabled ?? true,
    createdAt: at,
    updatedAt: at,
  }
  return { state: { ...state, routines: [...state.routines, routine] }, routine }
}

export function updateRoutine(
  state: LedgerState,
  routineId: string,
  patch: Partial<Omit<ConsumptionRoutine, "id" | "itemId" | "createdAt">>,
  at = Date.now(),
): LedgerState {
  return {
    ...state,
    routines: state.routines.map((routine) =>
      routine.id === routineId ? { ...routine, ...patch, updatedAt: at } : routine,
    ),
  }
}

export function deleteRoutine(state: LedgerState, routineId: string): LedgerState {
  return {
    ...state,
    routines: state.routines.filter((routine) => routine.id !== routineId),
    occurrences: state.occurrences.filter((occurrence) => occurrence.routineId !== routineId),
  }
}

export function occurrenceId(routineId: string, scheduledAt: number): string {
  return `${routineId}:${scheduledAt}`
}

function setOccurrenceStatus(
  state: LedgerState,
  occurrenceIdValue: string,
  status: RoutineOccurrenceStatus,
  at: number,
): LedgerState {
  return {
    ...state,
    occurrences: state.occurrences.map((occurrence) =>
      occurrence.id === occurrenceIdValue
        ? {
            ...occurrence,
            status,
            snoozedUntil: undefined,
            ...(status === "completed" ? { completedAt: at } : { skippedAt: at }),
          }
        : occurrence,
    ),
  }
}

export function completeOccurrence(
  state: LedgerState,
  routineId: string,
  occurrenceIdValue: string,
  at = Date.now(),
): LedgerState {
  const occurrence = state.occurrences.find((candidate) => candidate.id === occurrenceIdValue)
  const routine = state.routines.find((candidate) => candidate.id === routineId)
  const item = occurrence && state.items.find((candidate) => candidate.id === occurrence.itemId)
  if (!occurrence || occurrence.routineId !== routineId || !routine || !item || item.archivedAt) {
    return state
  }
  if (occurrence.status !== "pending") return state
  return setOccurrenceStatus(
    recordUse(state, occurrence.itemId, occurrence.quantity ?? routine.quantity, at),
    occurrenceIdValue,
    "completed",
    at,
  )
}

export function skipOccurrence(
  state: LedgerState,
  occurrenceIdValue: string,
  at = Date.now(),
): LedgerState {
  const occurrence = state.occurrences.find((candidate) => candidate.id === occurrenceIdValue)
  if (!occurrence || occurrence.status !== "pending") return state
  return setOccurrenceStatus(state, occurrenceIdValue, "skipped", at)
}

export function snoozeOccurrence(
  state: LedgerState,
  occurrenceIdValue: string,
  until: number,
): LedgerState {
  return {
    ...state,
    occurrences: state.occurrences.map((occurrence) =>
      occurrence.id === occurrenceIdValue && occurrence.status === "pending"
        ? { ...occurrence, snoozedUntil: until }
        : occurrence,
    ),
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
  const item = state.items.find((candidate) => candidate.id === itemId)
  if (!item) return state
  const safeAmount = Math.max(0, amount)
  const nextItems =
    item.trackingMode === "consumption"
      ? state.items.map((candidate) =>
          candidate.id === itemId
            ? {
                ...candidate,
                trackingMode: "inventory" as const,
                packSize: Math.max(1, candidate.packSize || Math.ceil(safeAmount) || 1),
              }
            : candidate,
        )
      : state.items
  return {
    ...state,
    items: nextItems,
    events: [
      ...state.events,
      {
        id: makeId(),
        itemId,
        at: at ?? Date.now(),
        kind: "baseline",
        amount: safeAmount,
        forceStock: true,
      },
    ],
  }
}

/** Disables predefined stock tracking for an item while keeping its usage history. */
export function clearPredefinedStock(state: LedgerState, itemId: string): LedgerState {
  return updateItem(state, itemId, { trackingMode: "consumption", packSize: 0 })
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
    routines: state.routines.filter((routine) => routine.itemId !== itemId),
    occurrences: state.occurrences.filter((occurrence) => occurrence.itemId !== itemId),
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

  if (!opening && item.trackingMode === "consumption") {
    return { ...state, events: state.events.filter((e) => e.itemId !== itemId) }
  }
  const kept = opening
    ? [opening]
    : [{ id: makeId(), itemId, at: item.createdAt, kind: "baseline" as const, amount: 0 }]

  return { ...state, events: [...state.events.filter((e) => e.itemId !== itemId), ...kept] }
}
