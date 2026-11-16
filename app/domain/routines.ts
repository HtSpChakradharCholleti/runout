import { occurrenceId, type LedgerState } from "./store"
import type { ConsumptionRoutine, RoutineOccurrence } from "./types"

const DAY_MS = 24 * 60 * 60 * 1000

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
    const daysSinceCreation = Math.floor((cursorAt - startOfDay(routine.createdAt)) / DAY_MS)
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
): RoutineOccurrence[] {
  const through = now + horizonDays * DAY_MS
  const existing = new Map(occurrences.map((occurrence) => [occurrence.id, occurrence]))
  const result: RoutineOccurrence[] = []

  for (const routine of routines) {
    if (!routine.enabled || !routine.remindersEnabled) continue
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
              snoozedUntil: undefined,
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
  const planned = upcomingOccurrences(state.routines, state.occurrences, now, horizonDays)
  const known = new Set(state.occurrences.map((occurrence) => occurrence.id))
  const plannedIds = new Set(planned.map((occurrence) => occurrence.id))
  const retained = state.occurrences.filter(
    (occurrence) => occurrence.status !== "pending" || plannedIds.has(occurrence.id),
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
