import { occurrenceId, type LedgerState } from "./store"
import type { ConsumptionRoutine, RoutineOccurrence } from "./types"

const DAY_MS = 24 * 60 * 60 * 1000

/** Expected average units consumed per day from a schedule. */
export function scheduleBurnPerDay(
  routine: Pick<ConsumptionRoutine, "frequency" | "quantity" | "enabled"> | undefined,
): number {
  if (!routine || !routine.enabled || routine.quantity <= 0) return 0
  switch (routine.frequency.kind) {
    case "daily":
      return routine.quantity
    case "interval":
      return routine.quantity / Math.max(1, routine.frequency.everyDays)
    case "weekdays": {
      const uniqueDays = new Set(routine.frequency.weekdays.filter((d) => d >= 0 && d <= 6))
      if (uniqueDays.size === 0) return 0
      return (routine.quantity * uniqueDays.size) / 7
    }
  }
}

export function nextRoutineTimes(
  routine: ConsumptionRoutine,
  from: number,
  through: number,
): number[] {
  const first = new Date(from)
  first.setHours(0, 0, 0, 0)
  const last = new Date(through)
  last.setHours(0, 0, 0, 0)
  const times: number[] = []

  for (
    let cursor = first;
    cursor.getTime() <= last.getTime();
    cursor.setDate(cursor.getDate() + 1)
  ) {
    const cursorAt = cursor.getTime()
    const date = new Date(cursorAt)
    const day = date.getDay()
    const daysSinceCreation = Math.round((cursorAt - startOfDay(routine.createdAt)) / DAY_MS)
    const matches =
      routine.frequency.kind === "daily" ||
      (routine.frequency.kind === "weekdays" && routine.frequency.weekdays.includes(day)) ||
      (routine.frequency.kind === "interval" &&
        daysSinceCreation >= 0 &&
        daysSinceCreation % Math.max(1, routine.frequency.everyDays) === 0)
    if (!matches) continue
    date.setHours(routine.hour, routine.minute, 0, 0)
    if (date.getTime() >= from && date.getTime() <= through) times.push(date.getTime())
  }

  return times
}

export function upcomingOccurrences(
  routines: ConsumptionRoutine[],
  occurrences: RoutineOccurrence[],
  now: number,
  horizonDays = 30,
  options?: { remindersOnly?: boolean },
): RoutineOccurrence[] {
  const through = now + horizonDays * DAY_MS
  const existing = new Map(occurrences.map((occurrence) => [occurrence.id, occurrence]))
  const remindersOnly = options?.remindersOnly ?? false
  const result: RoutineOccurrence[] = []

  for (const routine of routines) {
    if (!routine.enabled || (remindersOnly && !routine.remindersEnabled)) continue
    for (const scheduledAt of nextRoutineTimes(routine, now, through)) {
      const id = occurrenceId(routine.id, scheduledAt)
      const current = existing.get(id)
      if (current?.status === "completed" || current?.status === "skipped") continue
      result.push(
        current
          ? {
              ...current,
              scheduledAt,
              quantity: routine.quantity,
            }
          : {
              id,
              routineId: routine.id,
              itemId: routine.itemId,
              scheduledAt,
              quantity: routine.quantity,
              status: "pending",
            },
      )
    }
  }
  return result
}

export function reconcileOccurrences(
  state: LedgerState,
  now: number,
  horizonDays = 30,
): LedgerState {
  const todayStart = startOfDay(now)
  const routineById = new Map(state.routines.map((routine) => [routine.id, routine]))
  const extraDays = Math.ceil((now - todayStart) / DAY_MS)
  const planned = upcomingOccurrences(
    state.routines,
    state.occurrences,
    todayStart,
    horizonDays + extraDays,
  ).filter((occurrence) => {
    const routine = routineById.get(occurrence.routineId)
    return (
      routine !== undefined &&
      occurrence.scheduledAt >= routine.createdAt &&
      occurrence.scheduledAt <= now + horizonDays * DAY_MS
    )
  })
  const plannedById = new Map(planned.map((occurrence) => [occurrence.id, occurrence]))
  const known = new Set(state.occurrences.map((occurrence) => occurrence.id))
  const retained = state.occurrences
    .filter((occurrence) => occurrence.status !== "pending" || plannedById.has(occurrence.id))
    .map((occurrence) =>
      occurrence.status === "pending" ? (plannedById.get(occurrence.id) ?? occurrence) : occurrence,
    )
  const missing = planned.filter((occurrence) => !known.has(occurrence.id))
  const nextOccurrences = [...retained, ...missing]
  const changed =
    nextOccurrences.length !== state.occurrences.length ||
    nextOccurrences.some((occurrence, index) => {
      const previous = state.occurrences[index]
      return (
        !previous ||
        previous.id !== occurrence.id ||
        previous.quantity !== occurrence.quantity ||
        previous.scheduledAt !== occurrence.scheduledAt ||
        previous.snoozedUntil !== occurrence.snoozedUntil
      )
    })
  return changed ? { ...state, occurrences: nextOccurrences } : state
}

function startOfDay(timestamp: number): number {
  const date = new Date(timestamp)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}
