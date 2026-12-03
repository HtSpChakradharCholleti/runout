import {
  BURN_WINDOW_DAYS,
  bucketDailyUse,
  compareByUrgency,
  computeRunway,
  DAY_MS,
  formatRunway,
  formatUnits,
  stockFraction,
} from "./runway"
import {
  addItem,
  clearPredefinedStock,
  deleteItem,
  emptyLedger,
  refill,
  resetHistory,
  setStock,
  undoLast,
  recordUse,
} from "./store"
import type { ConsumptionRoutine, Item, LedgerEvent } from "./types"

const NOW = new Date(2026, 8, 13, 12, 0, 0).getTime()

const baseItem: Item = {
  id: "i1",
  name: "Coffee",
  emoji: "☕",
  categoryId: "coffee",
  unit: "cups",
  packSize: 28,
  lowRunwayDays: 5,
  createdAt: NOW - 60 * DAY_MS,
}

/** `id` defaults to the kind, which is enough when a test has one event per kind. */
const ev = (
  kind: LedgerEvent["kind"],
  amount: number,
  daysAgo: number,
  id: string = kind,
): LedgerEvent => ({
  id,
  itemId: "i1",
  at: NOW - daysAgo * DAY_MS,
  kind,
  amount,
})

const run = (events: LedgerEvent[], item: Item = baseItem) => computeRunway(item, events, NOW)

describe("computeRunway", () => {
  it("keeps consumption-only items out of stock and runway calculations", () => {
    const item: Item = {
      ...baseItem,
      trackingMode: "consumption",
      packSize: 0,
    }
    const events = [ev("use", 1, 10, "u1"), ev("use", 1, 4, "u2"), ev("use", 1, 1, "u3")]
    const r = run(events, item)

    expect(r.stock).toBe(0)
    expect(r.rawStock).toBe(0)
    expect(r.status).toBe("unknown")
    expect(r.projectedEmptyAt).toBeUndefined()
    expect(r.useCount).toBe(3)
    expect(r.avgUseIntervalDays).toBeCloseTo(4.5, 1)
  })

  describe("consumption-only items", () => {
    it("creates no fabricated opening stock or pack", () => {
      const result = addItem(emptyLedger, {
        name: "Toothpaste",
        emoji: "🪥",
        categoryId: "bathroom",
        unit: "uses",
        trackingMode: "consumption",
        lowRunwayDays: 5,
      })

      expect(result.item.trackingMode).toBe("consumption")
      expect(result.item.packSize).toBe(0)
      expect(result.state.events).toEqual([])
    })
  })

  it("derives current stock from the ledger", () => {
    const r = run([ev("baseline", 10, 20), ev("use", 3, 5), ev("refill", 4, 2)])
    expect(r.stock).toBe(11)
  })

  it("never reports negative stock but keeps the raw deficit", () => {
    const r = run([ev("baseline", 2, 10), ev("use", 5, 1)])
    expect(r.stock).toBe(0)
    expect(r.rawStock).toBe(-3)
    expect(r.status).toBe("gone")
  })

  it("computes burn per day over the observed window", () => {
    // 10 units over 5 observed days => 2/day
    const r = run([ev("baseline", 20, 5), ev("use", 10, 2.5)])
    expect(r.observedDays).toBeCloseTo(5, 1)
    expect(r.burnPerDay).toBeCloseTo(2, 1)
  })

  it("projects runway as stock divided by burn", () => {
    const events = [ev("baseline", 30, 10)]
    // ten days of exactly 2/day => 20 used, 10 left, burn of 2/day => 5 days of runway
    for (let d = 9; d >= 0; d -= 1) events.push(ev("use", 2, d, `u${d}`))
    const r = run(events)
    expect(r.stock).toBe(10)
    expect(r.burnPerDay).toBeCloseTo(2, 1)
    expect(r.daysLeft).toBeCloseTo(5, 0)
    expect(r.status).toBe("low")
  })

  it("treats an unburned item as steady rather than infinite-urgent", () => {
    const r = run([ev("baseline", 9, 10)])
    expect(r.burnPerDay).toBe(0)
    expect(r.daysLeft).toBe(Number.POSITIVE_INFINITY)
    expect(r.status).toBe("unknown")
  })

  it("marks a brand new item as warming up", () => {
    const r = run([ev("baseline", 10, 0)], { ...baseItem, createdAt: NOW - DAY_MS })
    expect(r.isWarmingUp).toBe(true)
  })

  it("clears warming up once there is real history", () => {
    const events = [ev("baseline", 40, 20)]
    for (let d = 19; d >= 1; d -= 1) events.push(ev("use", 1, d, `u${d}`))
    expect(run(events).isWarmingUp).toBe(false)
  })

  it("counts run-outs when stock crosses to zero", () => {
    const r = run([
      ev("baseline", 2, 20, "b"),
      ev("use", 2, 15, "u1"),
      ev("refill", 2, 14, "r1"),
      ev("use", 2, 10, "u2"),
    ])
    expect(r.runOutCount).toBe(2)
    expect(r.lastRanOutAt).toBe(NOW - 10 * DAY_MS)
  })

  it("does not count a baseline as a run-out", () => {
    const r = run([ev("baseline", 5, 10, "b1"), ev("baseline", 0, 5, "b2")])
    expect(r.runOutCount).toBe(0)
  })

  it("averages refill cadence", () => {
    const r = run([ev("refill", 10, 20), ev("refill", 10, 10), ev("refill", 10, 0, "r3")])
    expect(r.avgRefillIntervalDays).toBeCloseTo(10, 0)
  })

  it("ignores events belonging to other items", () => {
    const foreign: LedgerEvent = { ...ev("use", 99, 1), itemId: "other" }
    expect(run([ev("baseline", 10, 5), foreign]).stock).toBe(10)
  })

  it("truncates history at the most recent baseline", () => {
    // 100 units used, then the user says "actually I have 4"
    const r = run([
      ev("baseline", 100, 30, "b1"),
      ev("use", 96, 3, "u"),
      ev("baseline", 4, 1, "b2"),
    ])
    expect(r.stock).toBe(4)
    // burn window restarts at the baseline, so only 1 observed day
    expect(r.observedDays).toBeCloseTo(1, 0)
    expect(r.usedInWindow).toBe(0)
  })

  it("clamps the burn window to the trailing 30 days", () => {
    // one enormous use 40 days ago must not inflate today's rate
    const r = run([ev("baseline", 100, 45), ev("use", 40, 40, "old"), ev("use", 2, 1, "new")])
    expect(r.usedInWindow).toBe(2)
    expect(r.observedDays).toBeCloseTo(BURN_WINDOW_DAYS, 0)
  })

  it("sorts gone ahead of low ahead of ok ahead of unknown", () => {
    const gone = { ...run([ev("baseline", 1, 1), ev("use", 1, 0, "u")]), itemId: "gone" }
    // 30 - 20 used over 10 observed days => 10 left at 2/day => exactly 5 days => low
    const tenDaysOfUses = Array.from({ length: 10 }, (_, i) => ev("use", 2, 9 - i, `u${i}`))
    const low = { ...run([ev("baseline", 30, 10, "bl"), ...tenDaysOfUses]), itemId: "low" }
    const steady = { ...run([ev("baseline", 50, 5)]), itemId: "steady" }
    expect(gone.status).toBe("gone")
    expect(low.status).toBe("low")
    expect(steady.status).toBe("unknown")
    const sorted = [steady, low, gone].sort(compareByUrgency).map((r) => r.itemId)
    expect(sorted).toEqual(["gone", "low", "steady"])
  })
})

describe("bucketDailyUse", () => {
  it("zero-fills every day in the window", () => {
    const buckets = bucketDailyUse([], NOW - 6 * DAY_MS, NOW)
    expect(buckets).toHaveLength(7)
    expect(buckets.every((b) => b.units === 0)).toBe(true)
  })

  it("groups uses by local calendar day, oldest first", () => {
    const uses = [ev("use", 2, 1, "a"), ev("use", 3, 1, "b"), ev("use", 1, 3, "c")]
    const buckets = bucketDailyUse(uses, NOW - 3 * DAY_MS, NOW)
    expect(buckets.map((b) => b.units)).toEqual([1, 0, 5, 0])
  })
})

describe("formatters", () => {
  it("drops pointless decimals on whole units", () => {
    expect(formatUnits(3)).toBe("3")
    expect(formatUnits(3.5)).toBe("3.5")
    expect(formatUnits(0.30000000000000004)).toBe("0.3")
    expect(formatUnits(Number.POSITIVE_INFINITY)).toBe("∞")
  })

  it("phrases runway like a person, not a spreadsheet", () => {
    expect(formatRunway(0)).toBe("gone")
    expect(formatRunway(0.4)).toBe("today")
    expect(formatRunway(1)).toBe("1 day")
    expect(formatRunway(4)).toBe("4 days")
    expect(formatRunway(21)).toBe("3 weeks")
    expect(formatRunway(75)).toBe("2 months")
    expect(formatRunway(Number.POSITIVE_INFINITY)).toBe("steady")
  })
})

describe("stockFraction", () => {
  it("scales against pack size and clamps to a full bar", () => {
    const r = run([ev("baseline", 14, 1)])
    expect(stockFraction(r, 28)).toBe(0.5)
    expect(stockFraction({ ...r, stock: 99 }, 28)).toBe(1)
  })
})

describe("store operations", () => {
  it("seeds a baseline when adding an item", () => {
    const { state, item } = addItem(emptyLedger, {
      name: "  Beans  ",
      emoji: "☕",
      categoryId: "coffee",
      unit: "  ",
      packSize: 0,
      startingStock: 7,
      lowRunwayDays: 0,
      at: NOW,
    })
    expect(item.name).toBe("Beans")
    expect(item.unit).toBe("units") // blank unit falls back
    expect(item.packSize).toBe(1) // never below one
    expect(item.lowRunwayDays).toBe(1)
    expect(state.events).toHaveLength(1)
    expect(state.events[0].kind).toBe("baseline")
    expect(state.events[0].amount).toBe(7)
  })

  it("is immutable — inputs are never mutated", () => {
    const { state } = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 1,
      startingStock: 5,
      lowRunwayDays: 3,
      at: NOW,
    })
    const before = state.events.length
    refill(state, state.items[0].id, 10)
    expect(state.events).toHaveLength(before)
  })

  it("undoes only the last use, repeatedly", () => {
    let s = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 1,
      startingStock: 10,
      lowRunwayDays: 3,
      at: NOW,
    }).state
    const id = s.items[0].id
    s = recordUse(s, id, 1, NOW - DAY_MS)
    s = recordUse(s, id, 1, NOW)
    expect(s.events.filter((e) => e.kind === "use")).toHaveLength(2)

    // the most recent use must be the one that leaves
    s = undoLast(s, id, "use")
    expect(s.events.filter((e) => e.kind === "use")).toHaveLength(1)
    expect(s.events.find((e) => e.kind === "use")?.at).toBe(NOW - DAY_MS)
  })

  it("does nothing when there is nothing to undo", () => {
    const { state } = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 1,
      startingStock: 1,
      lowRunwayDays: 3,
      at: NOW,
    })
    expect(undoLast(state, state.items[0].id, "use")).toBe(state)
  })

  it("deletes an item without orphaning its events", () => {
    let s = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 1,
      startingStock: 1,
      lowRunwayDays: 3,
      at: NOW,
    }).state
    s = recordUse(s, s.items[0].id, 1, NOW)
    s = recordUse(s, s.items[0].id, 1, NOW)
    const gone = deleteItem(s, s.items[0].id)
    expect(gone.items).toHaveLength(0)
    expect(gone.events).toHaveLength(0)
  })

  it("keeps a hand correction even when a use is logged after it", () => {
    // The regression: "I have 2 left" must not be silently spent down by a use
    // that happens to carry a later timestamp than the correction.
    let s = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 10,
      startingStock: 10,
      lowRunwayDays: 3,
      at: NOW - 10 * DAY_MS,
    }).state
    const id = s.items[0].id
    s = setStock(s, id, 2, NOW - DAY_MS)
    s = recordUse(s, id, 1, NOW)
    expect(computeRunway(s.items[0], s.events, NOW).stock).toBe(2)
  })

  it("keeps usage history when stock is hand-corrected", () => {
    // A correction fixes the count; it must not invalidate the burn rate.
    let s = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 10,
      startingStock: 40,
      lowRunwayDays: 3,
      at: NOW - 20 * DAY_MS,
    }).state
    const id = s.items[0].id
    for (let d = 19; d >= 1; d -= 1) s = recordUse(s, id, 1, NOW - d * DAY_MS)
    s = setStock(s, id, 6, NOW)
    const r = computeRunway(s.items[0], s.events, NOW)
    expect(r.stock).toBe(6)
    expect(r.usedInWindow).toBeCloseTo(19, 0)
    expect(r.isWarmingUp).toBe(false)
  })

  it("sets exact stock via a new baseline", () => {
    let s = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 10,
      startingStock: 10,
      lowRunwayDays: 3,
      at: NOW,
    }).state
    const id = s.items[0].id
    s = recordUse(s, id, 4, NOW - 2 * DAY_MS)
    s = setStock(s, id, 2, NOW - DAY_MS)
    expect(computeRunway(s.items[0], s.events, NOW).stock).toBe(2)
  })

  describe("schedule-first tracking with optional predefined quantities", () => {
    it("omits baseline when adding an item without predefined quantities", () => {
      const result = addItem(emptyLedger, {
        name: "Vitamins",
        emoji: "💊",
        categoryId: "health",
        unit: "pills",
        at: NOW,
      })

      expect(result.item.trackingMode).toBe("consumption")
      expect(result.item.packSize).toBe(0)
      expect(result.state.events).toEqual([])
    })

    it("derives burn rate and active status from schedule without predefined stock", () => {
      const item: Item = {
        ...baseItem,
        trackingMode: "consumption",
        packSize: 0,
        createdAt: NOW,
      }
      const routine: ConsumptionRoutine = {
        id: "r1",
        itemId: item.id,
        frequency: { kind: "interval", everyDays: 2 },
        hour: 8,
        minute: 0,
        quantity: 3,
        remindersEnabled: false,
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      }

      const r = computeRunway(item, [], NOW, routine)
      expect(r.hasPredefinedStock).toBe(false)
      expect(r.hasSchedule).toBe(true)
      expect(r.scheduledBurnPerDay).toBe(1.5)
      expect(r.burnPerDay).toBe(1.5)
      expect(r.scheduledQuantityPerUse).toBe(3)
      expect(r.status).toBe("ok")
      expect(r.isWarmingUp).toBe(false)
      expect(r.projectedEmptyAt).toBeUndefined()
    })

    it("projects runway immediately when schedule and optional predefined stock are combined", () => {
      const { state, item } = addItem(emptyLedger, {
        name: "Coffee beans",
        emoji: "☕",
        categoryId: "coffee",
        unit: "cups",
        startingStock: 14,
        packSize: 28,
        lowRunwayDays: 5,
        at: NOW,
      })
      const routine: ConsumptionRoutine = {
        id: "r2",
        itemId: item.id,
        frequency: { kind: "daily" },
        hour: 8,
        minute: 0,
        quantity: 2,
        remindersEnabled: true,
        enabled: true,
        createdAt: NOW,
        updatedAt: NOW,
      }

      const r = computeRunway(item, state.events, NOW, routine)
      expect(r.hasPredefinedStock).toBe(true)
      expect(r.hasSchedule).toBe(true)
      expect(r.stock).toBe(14)
      expect(r.burnPerDay).toBe(2)
      expect(r.daysLeft).toBe(7)
      expect(r.status).toBe("ok")
      expect(r.isWarmingUp).toBe(false)
    })

    it("allows enabling and clearing optional predefined stock on an existing item", () => {
      let s = addItem(emptyLedger, {
        name: "Oat milk",
        emoji: "🥛",
        categoryId: "kitchen",
        unit: "cups",
        at: NOW - 2 * DAY_MS,
      }).state
      const id = s.items[0].id
      s = recordUse(s, id, 2, NOW - DAY_MS)

      s = setStock(s, id, 8, NOW)
      expect(computeRunway(s.items[0], s.events, NOW).hasPredefinedStock).toBe(true)
      expect(computeRunway(s.items[0], s.events, NOW).stock).toBe(8)

      s = clearPredefinedStock(s, id)
      const cleared = computeRunway(s.items[0], s.events, NOW)
      expect(cleared.hasPredefinedStock).toBe(false)
      expect(cleared.stock).toBe(0)
      expect(cleared.useCount).toBe(1)
    })
  })

  it("reset history keeps the opening baseline and drops the rest", () => {
    let s = addItem(emptyLedger, {
      name: "x",
      emoji: "x",
      categoryId: "other",
      unit: "u",
      packSize: 10,
      startingStock: 10,
      lowRunwayDays: 3,
      at: NOW,
    }).state
    const id = s.items[0].id
    s = recordUse(s, id, 3, NOW - DAY_MS)
    s = refill(s, id, 5, NOW)
    s = resetHistory(s, id)
    expect(s.events).toHaveLength(1)
    expect(s.events[0].kind).toBe("baseline")
    expect(s.events[0].amount).toBe(10)
  })
})
