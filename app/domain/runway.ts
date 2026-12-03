import { scheduleBurnPerDay } from "./routines"
import type {
  ConsumptionRoutine,
  DayBucket,
  Item,
  LedgerEvent,
  Runway,
  RunwayStatus,
} from "./types"

export const DAY_MS = 24 * 60 * 60 * 1000

/**
 * How much trailing history feeds the burn-rate estimate. Long enough to smooth
 * out a light week, short enough that a change of habit catches up in a month.
 */
export const BURN_WINDOW_DAYS = 30

/** Below this much history we show the projection but flag it as a guess. */
export const WARM_UP_DAYS = 3

/** Units are counted to this precision; avoids 0.30000000000000004 showing up in UI. */
const EPS = 1e-9

export function round2(n: number): number {
  if (!Number.isFinite(n)) return n
  return Math.round(n * 100) / 100
}

/** Local midnight for a timestamp — day boundaries should follow the user's clock. */
export function dayStart(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** Stable, collision-unlikely id without pulling in a uuid dependency. */
export function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

const byTime = (a: LedgerEvent, b: LedgerEvent) => a.at - b.at || a.id.localeCompare(b.id)

/**
 * The most recent event that declares "the shelf holds exactly this many units
 * right now", ignoring normal chronological replay. Returns null when the item
 * has never been hand-corrected, which is the common case.
 */
function findStockAnchor(events: LedgerEvent[]): LedgerEvent | null {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const e = events[i]
    if (e.kind === "baseline" && e.forceStock) return e
  }
  return null
}

/**
 * Walks the ledger oldest-to-newest and derives stock, burn, and run-out history.
 *
 * A `baseline` event truncates history: stock becomes exactly its amount and the
 * burn window restarts. That is what makes "actually, I have 6 left, I miscounted"
 * behave correctly without having to invent a correction event type.
 *
 * An *explicit* correction (baseline + `forceStock`) is stronger still: it wins
 * over `use` events timestamped after it, because the user is stating the count
 * they can see right now. Seeded and creation baselines keep normal replay order.
 */
export function computeRunway(
  item: Item,
  allEvents: LedgerEvent[],
  now: number,
  routines?: ConsumptionRoutine | ConsumptionRoutine[],
): Runway {
  const events = allEvents.filter((e) => e.itemId === item.id).sort(byTime)
  const hasStockBaseline = events.some((event) => event.kind === "baseline")
  const hasPredefinedStock = item.trackingMode !== "consumption" && hasStockBaseline

  const routineList = routines ? (Array.isArray(routines) ? routines : [routines]) : []
  const activeRoutines = routineList.filter((r) => r.itemId === item.id && r.enabled)
  const rawScheduledBurnPerDay = activeRoutines.reduce(
    (sum, routine) => sum + scheduleBurnPerDay(routine),
    0,
  )
  const hasSchedule = rawScheduledBurnPerDay > EPS
  const scheduledQuantityPerUse = activeRoutines.length > 0 ? activeRoutines[0].quantity : undefined

  // ---- stock + run-out detection -------------------------------------------
  let rawStock = 0
  let runOutCount = 0
  let lastRanOutAt: number | undefined
  let lastRefillAt: number | undefined
  let lastBaselineAt = item.createdAt
  const refillTimes: number[] = []

  // An explicit correction anchors stock; uses after it are already counted in
  // what the user saw, so they are replayed for *history* but not against stock.
  const anchor = findStockAnchor(events)

  for (const e of events) {
    const before = rawStock
    if (e.kind === "baseline") {
      rawStock = e.amount
      // Only a *creation* baseline restarts the burn clock. A hand correction
      // fixes the count without invalidating months of perfectly good usage
      // history, so deliberately it does not touch lastBaselineAt.
      if (!e.forceStock) lastBaselineAt = e.at
    } else if (e.kind === "refill") {
      rawStock += e.amount
      lastRefillAt = e.at
      refillTimes.push(e.at)
    } else if (!anchor || e.at < anchor.at) {
      rawStock -= e.amount
    }
    // crossed from positive to (at or below) zero — that is a run-out
    if (before > EPS && rawStock <= EPS && e.kind !== "baseline") {
      runOutCount += 1
      lastRanOutAt = e.at
    }
  }

  if (anchor) rawStock = anchor.amount

  if (!hasPredefinedStock) rawStock = 0
  const stock = Math.max(0, rawStock)

  // ---- burn rate -----------------------------------------------------------
  // Measured from whichever is more recent: item birth, the last baseline reset,
  // or the start of the trailing window. Everything before that is stale history.
  // When an active schedule exists, the schedule defines the expected burn rate.
  const windowStart = Math.max(item.createdAt, lastBaselineAt, now - BURN_WINDOW_DAYS * DAY_MS)
  const observedMs = Math.max(0, now - windowStart)
  const observedDays = Math.max(observedMs / DAY_MS, 1)

  const windowUses = events.filter((e) => e.kind === "use" && e.at >= windowStart)
  const usedInWindow = windowUses.reduce((sum, e) => sum + e.amount, 0)
  const rawMeasuredBurnPerDay = usedInWindow / observedDays
  const rawBurnPerDay = hasSchedule ? rawScheduledBurnPerDay : rawMeasuredBurnPerDay
  const useIntervals = windowUses.slice(1).map((event, index) => event.at - windowUses[index].at)
  const avgUseIntervalDays =
    useIntervals.length > 0
      ? round2(
          useIntervals.reduce((sum, interval) => sum + interval, 0) / useIntervals.length / DAY_MS,
        )
      : undefined

  // ---- projection ----------------------------------------------------------
  let daysLeft: number
  if (!hasPredefinedStock) {
    daysLeft = Number.POSITIVE_INFINITY
  } else if (stock <= EPS) {
    daysLeft = 0
  } else if (rawBurnPerDay <= EPS) {
    daysLeft = Number.POSITIVE_INFINITY
  } else {
    daysLeft = stock / rawBurnPerDay
  }

  const projectedEmptyAt = Number.isFinite(daysLeft) ? now + daysLeft * DAY_MS : undefined

  // ---- status --------------------------------------------------------------
  let status: RunwayStatus
  if (!hasPredefinedStock) {
    status = hasSchedule ? "ok" : "unknown"
  } else if (stock <= EPS) {
    status = "gone"
  } else if (!Number.isFinite(daysLeft)) {
    status = "unknown"
  } else if (daysLeft <= item.lowRunwayDays) {
    status = "low"
  } else {
    status = "ok"
  }

  // ---- refill cadence ------------------------------------------------------
  let avgRefillIntervalDays: number | undefined
  if (refillTimes.length >= 2) {
    const spans = refillTimes.slice(1).map((t, i) => t - refillTimes[i])
    const avgMs = spans.reduce((a, b) => a + b, 0) / spans.length
    avgRefillIntervalDays = round2(avgMs / DAY_MS)
  }

  const lastUseAt = windowUses.length ? windowUses[windowUses.length - 1].at : undefined

  return {
    itemId: item.id,
    stock: round2(stock),
    rawStock: round2(rawStock),
    burnPerDay: round2(rawBurnPerDay),
    scheduledBurnPerDay: round2(rawScheduledBurnPerDay),
    hasSchedule,
    hasPredefinedStock,
    scheduledQuantityPerUse,
    daysLeft,
    projectedEmptyAt,
    status,
    usedInWindow: round2(usedInWindow),
    useCount: windowUses.length,
    avgUseIntervalDays,
    observedDays: round2(observedDays),
    runOutCount,
    lastRanOutAt,
    lastRefillAt,
    lastUseAt,
    avgRefillIntervalDays,
    dailyUse: bucketDailyUse(windowUses, windowStart, now),
    isWarmingUp: hasSchedule ? false : observedDays < WARM_UP_DAYS || windowUses.length < 3,
  }
}

/**
 * Usage per calendar day across the window, oldest first, zero-filled so a chart
 * has a stable number of bars whether or not you logged anything that day.
 */
export function bucketDailyUse(
  uses: LedgerEvent[],
  windowStart: number,
  now: number,
  maxDays: number = BURN_WINDOW_DAYS,
): DayBucket[] {
  const firstDay = dayStart(windowStart)
  const lastDay = dayStart(now)
  const spanDays = Math.max(0, Math.round((lastDay - firstDay) / DAY_MS))
  const dayCount = Math.min(spanDays + 1, maxDays)

  const buckets = new Map<number, number>()
  for (let i = 0; i < dayCount; i += 1) {
    buckets.set(firstDay + i * DAY_MS, 0)
  }
  for (const u of uses) {
    const key = dayStart(u.at)
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + u.amount)
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([at, units]) => ({ at, units: round2(units) }))
}

/** Lower sorts first. Gone is more urgent than low, unknown sinks to the bottom. */
export function urgencyRank(runway: Runway): number {
  switch (runway.status) {
    case "gone":
      return 0
    case "low":
      return 1
    case "ok":
      return 2
    default:
      return 3
  }
}

export function compareByUrgency(a: Runway, b: Runway): number {
  const rank = urgencyRank(a) - urgencyRank(b)
  if (rank !== 0) return rank
  // within a band, the fewest days of runway wins; Infinity sorts last
  if (a.daysLeft !== b.daysLeft) return a.daysLeft - b.daysLeft
  return 0
}

/** 0..1 for gauges. Full-scale is one pack, so a fresh top-up reads as "full". */
export function stockFraction(runway: Runway, packSize: number): number {
  if (packSize <= 0) return 0
  return Math.max(0, Math.min(1, runway.stock / packSize))
}

/**
 * Where the item's own warning level falls on the gauge, on the same 0..1 pack
 * scale as `stockFraction`: the amount of stock that would leave exactly
 * `lowRunwayDays` of runway at the current burn rate.
 *
 * Returns 0 — "no tick" — when there is no threshold or no measured burn, because
 * a tick drawn from a guessed rate would be the one number on the gauge that lies.
 */
export function warningFraction(runway: Runway, item: Item): number {
  if (item.packSize <= 0 || item.lowRunwayDays <= 0 || runway.burnPerDay <= 0) return 0
  return Math.max(0, Math.min(1, (runway.burnPerDay * item.lowRunwayDays) / item.packSize))
}

/** "cups" -> "cup"; leaves irregulars like "km" alone. */
export function singularizeUnit(unit: string): string {
  if (unit.length > 3 && unit.endsWith("es")) return unit.slice(0, -2)
  if (unit.length > 2 && unit.endsWith("s") && !unit.endsWith("ss")) return unit.slice(0, -1)
  return unit
}

/** "3.4" -> "3", "0.5" -> "0.5" — whole numbers should not read as decimals. */
export function formatUnits(n: number): string {
  if (!Number.isFinite(n)) return "∞"
  const r = round2(n)
  return Number.isInteger(r) ? String(r) : r.toFixed(1).replace(/\.0$/, "")
}

/**
 * A human runway phrase. "gone today" / "2 days" / "3 weeks".
 *
 * Deliberately vague past a month — nobody plans toilet paper in 47-day units.
 * Coarse units are floored, never rounded: a runway estimate should not
 * overstate how much time you have left, so 75 days reads as "2 months".
 */
export function formatRunway(daysLeft: number): string {
  if (!Number.isFinite(daysLeft)) return "steady"
  if (daysLeft <= 0) return "gone"
  if (daysLeft < 1) return "today"
  if (daysLeft < 2) return "1 day"
  if (daysLeft < 14) return `${Math.floor(daysLeft)} days`
  if (daysLeft < 60) return `${Math.floor(daysLeft / 7)} weeks`
  if (daysLeft < 365) return `${Math.floor(daysLeft / 30)} months`
  return `${Math.floor(daysLeft / 365)} years`
}
