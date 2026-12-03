import {
  createContext,
  type FC,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useMMKVString } from "react-native-mmkv"

import { reconcileOccurrences } from "@/domain/routines"
import { compareByUrgency, computeRunway } from "@/domain/runway"
import { seedState } from "@/domain/seed"
import {
  addItem as addItemOp,
  archiveItem as archiveItemOp,
  addRoutine as addRoutineOp,
  clearPredefinedStock as clearPredefinedStockOp,
  type LedgerState,
  completeOccurrence as completeOccurrenceOp,
  deleteRoutine as deleteRoutineOp,
  deleteItem as deleteItemOp,
  emptyLedger,
  skipOccurrence as skipOccurrenceOp,
  refill as refillOp,
  removeEvent as removeEventOp,
  resetHistory as resetHistoryOp,
  restoreItem as restoreItemOp,
  setStock as setStockOp,
  snoozeOccurrence as snoozeOccurrenceOp,
  undoLast as undoLastOp,
  updateRoutine as updateRoutineOp,
  updateItem as updateItemOp,
  recordUse,
  type NewRoutineInput,
  type NewItemInput,
} from "@/domain/store"
import type {
  ConsumptionRoutine,
  Item,
  LedgerEvent,
  RoutineOccurrence,
  Runway,
} from "@/domain/types"
import { syncNotifications } from "@/services/notifications"
import { storage } from "@/utils/storage"

const LEDGER_KEY = "runout.ledger.v1"
const SEEDED_KEY = "runout.seeded.v1"

/**
 * Runway is a function of wall-clock time, not just of the ledger — a bar of
 * soap does not wait for you to open the app to run out. We recompute on an
 * interval so a stale session still drifts toward the right answer.
 */
const RECALCULATE_MS = 60 * 1000

export interface RunoutContextType {
  items: Item[]
  events: LedgerEvent[]
  /** every non-archived item, most urgent first */
  runways: Runway[]
  /** epoch ms used for the current calculation pass */
  now: number
  isSeeded: boolean
  isReady: boolean
  runwayFor: (itemId: string) => Runway | undefined
  itemFor: (itemId: string) => Item | undefined
  routineFor: (itemId: string) => ConsumptionRoutine | undefined
  eventsFor: (itemId: string) => LedgerEvent[]
  addItem: (input: NewItemInput) => Item
  routines: ConsumptionRoutine[]
  occurrences: RoutineOccurrence[]
  addRoutine: (input: NewRoutineInput) => ConsumptionRoutine
  updateRoutine: (
    routineId: string,
    patch: Partial<Omit<ConsumptionRoutine, "id" | "itemId" | "createdAt">>,
  ) => void
  deleteRoutine: (routineId: string) => void
  completeOccurrence: (routineId: string, occurrenceId: string) => void
  skipOccurrence: (occurrenceId: string) => void
  snoozeOccurrence: (occurrenceId: string, until: number) => void
  refill: (itemId: string, amount: number) => void
  logUse: (itemId: string, amount?: number) => void
  setStock: (itemId: string, amount: number) => void
  clearPredefinedStock: (itemId: string) => void
  undoLastUse: (itemId: string) => boolean
  undoLastRefill: (itemId: string) => boolean
  removeEvent: (eventId: string) => void
  updateItem: (itemId: string, patch: Partial<Omit<Item, "id" | "createdAt">>) => void
  deleteItem: (itemId: string) => void
  archiveItem: (itemId: string) => void
  restoreItem: (itemId: string) => void
  resetHistory: (itemId: string) => void
  loadStarterKit: () => void
  clearAll: () => void
}

const RunoutContext = createContext<RunoutContextType | null>(null)

function parseLedger(raw: string | null | undefined): LedgerState {
  if (!raw) return emptyLedger
  try {
    const parsed = JSON.parse(raw) as Partial<LedgerState>
    if (!Array.isArray(parsed.items) || !Array.isArray(parsed.events)) return emptyLedger
    return {
      items: parsed.items as Item[],
      events: parsed.events as LedgerEvent[],
      routines: Array.isArray(parsed.routines) ? parsed.routines : [],
      occurrences: Array.isArray(parsed.occurrences) ? parsed.occurrences : [],
    }
  } catch {
    // A corrupt blob should degrade to an empty ledger, never a crash on launch.
    return emptyLedger
  }
}

export const RunoutProvider: FC<PropsWithChildren> = ({ children }) => {
  const [raw, setRaw] = useMMKVString(LEDGER_KEY, storage)
  const [seededFlag, setSeededFlag] = useMMKVString(SEEDED_KEY, storage)

  const state = useMemo(() => parseLedger(raw), [raw])

  // Commit through a ref so a burst of mutations (rapid taps on a + button)
  // always builds on the newest state rather than the one this render captured.
  const stateRef = useRef(state)
  stateRef.current = state

  const commit = useCallback(
    (next: LedgerState) => {
      stateRef.current = next
      setRaw(JSON.stringify(next))
    },
    [setRaw],
  )

  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), RECALCULATE_MS)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const reconciled = reconcileOccurrences(state, now)
    if (reconciled !== state) commit(reconciled)
  }, [commit, now, state])

  useEffect(() => {
    syncNotifications(state).catch(() => {})
  }, [state])

  const mutate = useCallback(
    (op: (s: LedgerState) => LedgerState) => commit(op(stateRef.current)),
    [commit],
  )

  const addItem = useCallback(
    (input: NewItemInput) => {
      const { state: next, item } = addItemOp(stateRef.current, input)
      commit(next)
      return item
    },
    [commit],
  )

  const addItemById = useCallback(
    (itemId: string) => stateRef.current.items.find((i) => i.id === itemId),
    [],
  )

  const eventsFor = useCallback(
    (itemId: string) =>
      stateRef.current.events
        .filter((e) => e.itemId === itemId)
        .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)),
    // state is the source of truth here — re-derive when it changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state],
  )

  const undoTail = useCallback(
    (itemId: string, kind: LedgerEvent["kind"]) => {
      const before = stateRef.current.events.length
      mutate((s) => undoLastOp(s, itemId, kind))
      return stateRef.current.events.length < before
    },
    [mutate],
  )

  const runways = useMemo(() => {
    return state.items
      .filter((i) => !i.archivedAt)
      .map((item) => computeRunway(item, state.events, now, state.routines))
      .sort(compareByUrgency)
  }, [state, now])

  const runwayIndex = useMemo(() => {
    const map = new Map<string, Runway>()
    for (const r of runways) map.set(r.itemId, r)
    return map
  }, [runways])

  const value = useMemo<RunoutContextType>(
    () => ({
      items: state.items,
      events: state.events,
      routines: state.routines,
      occurrences: state.occurrences,
      runways,
      now,
      isSeeded: seededFlag === "yes" || state.items.length > 0,
      isReady: true,
      runwayFor: (itemId) => runwayIndex.get(itemId),
      itemFor: addItemById,
      routineFor: (itemId) => state.routines.find((routine) => routine.itemId === itemId),
      eventsFor,
      addItem,
      addRoutine: (input) => {
        const { state: next, routine } = addRoutineOp(stateRef.current, input)
        commit(next)
        return routine
      },
      updateRoutine: (routineId, patch) => mutate((s) => updateRoutineOp(s, routineId, patch)),
      deleteRoutine: (routineId) => mutate((s) => deleteRoutineOp(s, routineId)),
      completeOccurrence: (routineId, occurrenceId) =>
        mutate((s) => completeOccurrenceOp(s, routineId, occurrenceId)),
      skipOccurrence: (occurrenceId) => mutate((s) => skipOccurrenceOp(s, occurrenceId)),
      snoozeOccurrence: (occurrenceId, until) =>
        mutate((s) => snoozeOccurrenceOp(s, occurrenceId, until)),
      refill: (itemId, amount) => mutate((s) => refillOp(s, itemId, amount)),
      logUse: (itemId, amount = 1) => mutate((s) => recordUse(s, itemId, amount)),
      setStock: (itemId, amount) => mutate((s) => setStockOp(s, itemId, amount)),
      clearPredefinedStock: (itemId) => mutate((s) => clearPredefinedStockOp(s, itemId)),
      undoLastUse: (itemId) => undoTail(itemId, "use"),
      undoLastRefill: (itemId) => undoTail(itemId, "refill"),
      removeEvent: (eventId) => mutate((s) => removeEventOp(s, eventId)),
      updateItem: (itemId, patch) => mutate((s) => updateItemOp(s, itemId, patch)),
      deleteItem: (itemId) => mutate((s) => deleteItemOp(s, itemId)),
      archiveItem: (itemId) => mutate((s) => archiveItemOp(s, itemId)),
      restoreItem: (itemId) => mutate((s) => restoreItemOp(s, itemId)),
      resetHistory: (itemId) => mutate((s) => resetHistoryOp(s, itemId)),
      loadStarterKit: () => {
        setSeededFlag("yes")
        commit(seedState(Date.now()))
      },
      clearAll: () => {
        setSeededFlag("yes")
        commit(emptyLedger)
      },
    }),
    [
      addItem,
      addItemById,
      commit,
      eventsFor,
      mutate,
      now,
      runwayIndex,
      runways,
      seededFlag,
      setSeededFlag,
      state,
      undoTail,
    ],
  )

  return <RunoutContext.Provider value={value}>{children}</RunoutContext.Provider>
}

export function useRunout(): RunoutContextType {
  const context = useContext(RunoutContext)
  if (!context) throw new Error("useRunout must be used within a RunoutProvider")
  return context
}

/** Handy for screens that only need the elapsed-time clock. */
export function useRunoutNow(): number {
  return useRunout().now
}
