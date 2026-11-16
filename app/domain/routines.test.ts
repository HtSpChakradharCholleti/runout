import { nextRoutineTimes, reconcileOccurrences, upcomingOccurrences } from "./routines"
import { completeOccurrence, occurrenceId, type LedgerState } from "./store"
import type { ConsumptionRoutine } from "./types"

const routine: ConsumptionRoutine = {
  id: "routine-1",
  itemId: "item-1",
  frequency: { kind: "daily" },
  hour: 8,
  minute: 0,
  quantity: 1,
  remindersEnabled: true,
  enabled: true,
  createdAt: new Date(2026, 0, 1, 7).getTime(),
  updatedAt: new Date(2026, 0, 1, 7).getTime(),
}

function state(): LedgerState {
  return {
    items: [
      {
        id: "item-1",
        name: "Test item",
        emoji: "x",
        categoryId: "other",
        unit: "unit",
        packSize: 10,
        lowRunwayDays: 5,
        createdAt: routine.createdAt,
      },
    ],
    events: [
      {
        id: "baseline",
        itemId: "item-1",
        at: routine.createdAt,
        kind: "baseline",
        amount: 10,
      },
    ],
    routines: [routine],
    occurrences: [],
  }
}

test("generates stable daily occurrence identities", () => {
  const from = new Date(2026, 0, 2, 9).getTime()
  const until = new Date(2026, 0, 4, 9).getTime()
  const times = nextRoutineTimes(routine, from, until)
  expect(times).toHaveLength(2)
  expect(upcomingOccurrences([routine], [], from)).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: occurrenceId(routine.id, times[0]) })]),
  )
})

test("does not generate disabled or completed occurrences", () => {
  const from = new Date(2026, 0, 2, 7).getTime()
  const occurrence = {
    id: occurrenceId(routine.id, new Date(2026, 0, 2, 8).getTime()),
    routineId: routine.id,
    itemId: routine.itemId,
    scheduledAt: new Date(2026, 0, 2, 8).getTime(),
    quantity: 1,
    status: "completed" as const,
  }
  expect(upcomingOccurrences([routine], [occurrence], from)).not.toContainEqual(occurrence)
  expect(upcomingOccurrences([{ ...routine, enabled: false }], [], from)).toHaveLength(0)
})

test("completion is idempotent and uses the occurrence quantity snapshot", () => {
  const occurrence = {
    id: "routine-1:1",
    routineId: routine.id,
    itemId: routine.itemId,
    scheduledAt: 1,
    quantity: 2,
    status: "pending" as const,
  }
  const initial = { ...state(), occurrences: [occurrence] }
  const completed = completeOccurrence(initial, routine.id, occurrence.id, 100)
  expect(completed.events).toHaveLength(2)
  expect(completed.events[1]).toMatchObject({ kind: "use", amount: 2, at: 100 })
  expect(completeOccurrence(completed, routine.id, occurrence.id, 200)).toBe(completed)
})

test("replaces pending occurrences when a routine schedule changes", () => {
  const now = new Date(2026, 0, 2, 7).getTime()
  const initial = reconcileOccurrences(state(), now)
  const completed = {
    ...initial,
    occurrences: initial.occurrences.map((occurrence, index) =>
      index === 0 ? { ...occurrence, status: "completed" as const } : occurrence,
    ),
  }
  const updatedRoutine = { ...routine, hour: 18, minute: 30, quantity: 2, updatedAt: now }
  const updated = reconcileOccurrences({ ...completed, routines: [updatedRoutine] }, now)

  expect(updated.occurrences.find((occurrence) => occurrence.status === "completed")).toEqual(
    expect.objectContaining({ status: "completed", quantity: 1 }),
  )
  expect(updated.occurrences.filter((occurrence) => occurrence.status === "pending")).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        scheduledAt: new Date(2026, 0, 2, 18, 30).getTime(),
        quantity: 2,
      }),
    ]),
  )
  expect(
    updated.occurrences.some(
      (occurrence) =>
        occurrence.status === "pending" && new Date(occurrence.scheduledAt).getHours() === 8,
    ),
  ).toBe(false)
})
