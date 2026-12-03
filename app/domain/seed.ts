import { makeId } from "./runway"
import type { LedgerState } from "./store"
import type {
  Category,
  CategoryId,
  ConsumptionRoutine,
  Item,
  LedgerEvent,
  RoutineFrequency,
} from "./types"

export const CATEGORIES: Category[] = [
  { id: "coffee", label: "Coffee", emoji: "☕" },
  { id: "kitchen", label: "Kitchen", emoji: "🍳" },
  { id: "bathroom", label: "Bathroom", emoji: "🧼" },
  { id: "home", label: "Home", emoji: "🏠" },
  { id: "tech", label: "Tech", emoji: "🔌" },
  { id: "health", label: "Health", emoji: "💊" },
  { id: "car", label: "Car", emoji: "🚗" },
  { id: "other", label: "Other", emoji: "📦" },
]

export function categoryFor(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1]
}

interface Blueprint {
  name: string
  emoji: string
  categoryId: CategoryId
  unit: string
  /** 0 / omitted means no predefined stock quantity — tracked purely by schedule & usage */
  packSize: number
  lowRunwayDays: number
  /** average units consumed per day */
  rate: number
  /** probability that a given day has no usage at all — real habits are lumpy */
  skip?: number
  /**
   * How much runway the item should have on the day you first open the app.
   * The generator works backwards from this so the first dashboard tells a
   * story — something gone, something low, something comfortable — instead of
   * rendering a flat wall of green.
   */
  targetDays: number
  /** roughly how many top-ups the history should contain */
  refills: number
  /** optional default schedule demonstrating schedule-based quantity tracking */
  schedule?: {
    frequency: RoutineFrequency
    hour: number
    minute: number
    quantity: number
  }
  note?: string
}

const BLUEPRINTS: Blueprint[] = [
  {
    name: "Coffee filters",
    emoji: "🫖",
    categoryId: "coffee",
    unit: "filters",
    packSize: 100,
    lowRunwayDays: 5,
    rate: 2,
    skip: 0.1,
    targetDays: 0,
    refills: 1,
    schedule: { frequency: { kind: "daily" }, hour: 7, minute: 30, quantity: 2 },
    note: "The one thing that is always out at 7am.",
  },
  {
    name: "Dish soap",
    emoji: "🧴",
    categoryId: "kitchen",
    unit: "pumps",
    packSize: 60,
    lowRunwayDays: 4,
    rate: 4,
    skip: 0.3,
    targetDays: 0,
    refills: 2,
  },
  {
    name: "Toilet paper",
    emoji: "🧻",
    categoryId: "bathroom",
    unit: "rolls",
    packSize: 12,
    lowRunwayDays: 4,
    rate: 0.6,
    skip: 0.1,
    targetDays: 3,
    refills: 2,
  },
  {
    name: "Oat milk",
    emoji: "🥛",
    categoryId: "kitchen",
    unit: "cartons",
    packSize: 4,
    lowRunwayDays: 3,
    rate: 0.5,
    skip: 0.4,
    targetDays: 2,
    refills: 3,
    schedule: { frequency: { kind: "interval", everyDays: 2 }, hour: 8, minute: 0, quantity: 1 },
  },
  {
    name: "Vitamins",
    emoji: "💊",
    categoryId: "health",
    unit: "pills",
    packSize: 0,
    lowRunwayDays: 7,
    rate: 1,
    skip: 0.15,
    targetDays: 0,
    refills: 0,
    schedule: { frequency: { kind: "daily" }, hour: 8, minute: 30, quantity: 1 },
    note: "Tracked on a daily schedule without needing to count the bottle.",
  },
  {
    name: "Coffee beans",
    emoji: "☕",
    categoryId: "coffee",
    unit: "cups",
    packSize: 28,
    lowRunwayDays: 5,
    rate: 2,
    skip: 0.05,
    targetDays: 9,
    refills: 3,
    schedule: { frequency: { kind: "daily" }, hour: 8, minute: 0, quantity: 2 },
    note: "One bag is about two weeks at home dose.",
  },
  {
    name: "Hand soap",
    emoji: "🧼",
    categoryId: "bathroom",
    unit: "pumps",
    packSize: 0,
    lowRunwayDays: 4,
    rate: 5,
    skip: 0.25,
    targetDays: 0,
    refills: 0,
    schedule: { frequency: { kind: "daily" }, hour: 20, minute: 0, quantity: 5 },
  },
  {
    name: "Laundry detergent",
    emoji: "🧺",
    categoryId: "home",
    unit: "loads",
    packSize: 32,
    lowRunwayDays: 6,
    rate: 0.45,
    skip: 0.55,
    targetDays: 20,
    refills: 1,
    schedule: {
      frequency: { kind: "weekdays", weekdays: [0, 3, 6] },
      hour: 10,
      minute: 0,
      quantity: 1,
    },
  },
  {
    name: "Trash bags",
    emoji: "🗑️",
    categoryId: "home",
    unit: "bags",
    packSize: 20,
    lowRunwayDays: 4,
    rate: 0.3,
    skip: 0.5,
    targetDays: 30,
    refills: 2,
  },
  {
    name: "Razor blades",
    emoji: "🪒",
    categoryId: "bathroom",
    unit: "shaves",
    packSize: 4,
    lowRunwayDays: 4,
    rate: 0.4,
    skip: 0.45,
    targetDays: 12,
    refills: 2,
    schedule: {
      frequency: { kind: "weekdays", weekdays: [1, 3, 5] },
      hour: 7,
      minute: 15,
      quantity: 1,
    },
  },
  {
    name: "Engine oil",
    emoji: "🚗",
    categoryId: "car",
    unit: "km",
    packSize: 10000,
    lowRunwayDays: 21,
    rate: 30,
    skip: 0.4,
    targetDays: 100,
    refills: 0,
    note: "Service interval, driven weekly.",
  },
  {
    name: "HVAC filter",
    emoji: "🌬️",
    categoryId: "home",
    unit: "filters",
    packSize: 1,
    lowRunwayDays: 14,
    rate: 0.033,
    targetDays: 45,
    refills: 1,
    schedule: { frequency: { kind: "interval", everyDays: 90 }, hour: 9, minute: 0, quantity: 1 },
    note: "Replaced on a calendar, roughly quarterly.",
  },
]

/** Deterministic PRNG so every fresh install seeds the identical shelf. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const DAY_MS = 24 * 60 * 60 * 1000
const HISTORY_DAYS = 45

/**
 * Builds a believable 45-day history for the starter shelf.
 *
 * Rather than replaying "refill whenever empty" — which pins stock near full and
 * makes every item look healthy — this generates usage first, spaces a plausible
 * number of refills through the timeline, and then *solves for the opening
 * baseline* that lands the item on its `targetDays` of runway today. Usage stays
 * jittered and occasionally skipped so burn rates look lived-in, and because
 * refills land on a fixed cadence rather than exactly when needed, the sloppier
 * items genuinely dip to zero mid-history and record real run-outs.
 *
 * Fully deterministic: the same seed produces the same shelf on every install.
 */
export function seedState(now: number = Date.now()): LedgerState {
  const rand = mulberry32(20260913)
  const items: Item[] = []
  const events: LedgerEvent[] = []
  const routines: ConsumptionRoutine[] = []

  for (const bp of BLUEPRINTS) {
    const createdAt = now - HISTORY_DAYS * DAY_MS
    const hasPredefined = bp.packSize > 0
    const item: Item = {
      id: makeId(),
      name: bp.name,
      emoji: bp.emoji,
      categoryId: bp.categoryId,
      unit: bp.unit,
      packSize: bp.packSize,
      trackingMode: hasPredefined ? "inventory" : "consumption",
      lowRunwayDays: bp.lowRunwayDays,
      createdAt,
      note: bp.note,
    }
    items.push(item)

    if (bp.schedule) {
      routines.push({
        id: makeId(),
        itemId: item.id,
        frequency: bp.schedule.frequency,
        hour: bp.schedule.hour,
        minute: bp.schedule.minute,
        quantity: bp.schedule.quantity,
        remindersEnabled: true,
        enabled: true,
        createdAt,
        updatedAt: createdAt,
      })
    }

    // 1. Usage history. Today is left empty — the day is still in progress, and
    //    a half-logged "today" would distort the since-midnight numbers.
    const uses: LedgerEvent[] = []
    for (let dayOffset = HISTORY_DAYS; dayOffset >= 1; dayOffset -= 1) {
      if (rand() < (bp.skip ?? 0)) continue
      const amount = spend(bp.rate, rand)
      if (amount <= 0) continue
      uses.push({
        id: makeId(),
        itemId: item.id,
        at: now - dayOffset * DAY_MS + jitterHour(rand),
        kind: "use",
        amount,
      })
    }
    const totalUsed = uses.reduce((sum, e) => sum + e.amount, 0)

    if (!hasPredefined) {
      events.push(...uses)
      continue
    }

    // 2. Refills on an even cadence. Deliberately *not* aligned to depletion, so
    //    stock dips to zero between them for fast-moving items.
    //
    //    An item whose packs outrun its lifetime usage can never be driven down
    //    to a low target — the opening stock would have to be negative. Those
    //    get fewer packs rather than a lying baseline, dropping the earliest
    //    first so the recent, visible cadence stays intact.
    const targetStock = bp.rate * bp.targetDays
    let refillCount = bp.refills
    while (refillCount > 0 && targetStock + totalUsed - refillCount * bp.packSize < 0) {
      refillCount -= 1
    }

    const refills: LedgerEvent[] = []
    for (let i = 1; i <= refillCount; i += 1) {
      const at = createdAt + (i / (refillCount + 1)) * HISTORY_DAYS * DAY_MS
      refills.push({ id: makeId(), itemId: item.id, at, kind: "refill", amount: bp.packSize })
    }
    const totalRefilled = refills.reduce((sum, e) => sum + e.amount, 0)

    // 3. Solve for the opening stock that yields the target runway today.
    const opening = Math.max(0, round1(targetStock + totalUsed - totalRefilled))
    uses.unshift({
      id: makeId(),
      itemId: item.id,
      at: createdAt,
      kind: "baseline",
      amount: opening,
    })

    events.push(...uses, ...refills)
  }

  // Two items added in the last couple of days, so the shelf also demonstrates
  // the "still learning your habits" state rather than pretending to know
  // everything on day one.
  const newcomers: Array<{
    name: string
    emoji: string
    categoryId: CategoryId
    unit: string
    packSize: number
    stock: number
    uses: number
  }> = [
    {
      name: "Water filter",
      emoji: "💧",
      categoryId: "home",
      unit: "filters",
      packSize: 2,
      stock: 1,
      uses: 0,
    },
    {
      name: "Lint roller sheets",
      emoji: "🧷",
      categoryId: "other",
      unit: "sheets",
      packSize: 30,
      stock: 22,
      uses: 3,
    },
  ]

  for (const n of newcomers) {
    const item: Item = {
      id: makeId(),
      name: n.name,
      emoji: n.emoji,
      categoryId: n.categoryId,
      unit: n.unit,
      packSize: n.packSize,
      trackingMode: "inventory",
      lowRunwayDays: 4,
      createdAt: now - 2 * DAY_MS,
    }
    items.push(item)
    events.push({
      id: makeId(),
      itemId: item.id,
      at: item.createdAt,
      kind: "baseline",
      amount: n.stock + n.uses,
    })
    for (let i = 0; i < n.uses; i += 1) {
      events.push({
        id: makeId(),
        itemId: item.id,
        at: now - DAY_MS + jitterHour(rand),
        kind: "use",
        amount: 1,
      })
    }
  }

  return { items, events, routines, occurrences: [] }
}

/** Rounds a day's usage to a sensible whole number of units for that item. */
function spend(rate: number, rand: () => number): number {
  if (rate >= 1) {
    const base = Math.round(rate)
    const spread = Math.max(1, Math.round(base * 0.35))
    return Math.max(1, base + Math.round((rand() * 2 - 1) * spread))
  }
  // fractional habits are discrete — one sponge a week is 1 sponge, some weeks
  return rand() < rate * 2 ? 1 : 0
}

function jitterHour(rand: () => number): number {
  // somewhere between 07:00 and 22:00
  return (7 + rand() * 15) * 60 * 60 * 1000
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}
