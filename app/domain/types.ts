/**
 * RunOut's domain model.
 *
 * The whole app rests on one idea: an item is not a task you complete, it is a
 * *supply that drains*. Everything about an item's state is derived from an
 * append-only ledger of events, which means there is no mutable "stock" number
 * to drift out of sync — the number is always recomputed from history.
 */

/** Broad grouping used for filtering and stats. Free-form, but these ship seeded. */
export type CategoryId =
  | "kitchen"
  | "bathroom"
  | "coffee"
  | "home"
  | "tech"
  | "health"
  | "car"
  | "other"

export interface Category {
  id: CategoryId
  label: string
  emoji: string
}

/**
 * An event in an item's ledger.
 *
 * - `baseline` — sets stock to `amount` and ignores everything before it. Emitted
 *   when an item is created, and again whenever the user corrects stock by hand.
 * - `refill`   — adds `amount` units (you bought more).
 * - `use`      — consumes `amount` units (defaults to 1).
 */
export type LedgerKind = "baseline" | "refill" | "use"

export interface LedgerEvent {
  id: string
  itemId: string
  /** epoch milliseconds */
  at: number
  kind: LedgerKind
  amount: number
  /** set when a use was logged retroactively, or by undo — purely cosmetic */
  note?: string
  /**
   * A baseline carrying `forceStock` outranks *later* `use` events too.
   *
   * Without this, correcting stock to "2 left" while a use from ten minutes ago
   * sits later in the timeline would be immediately spent down to 1 — the
   * correction would silently do nothing. The correction itself is the anchor:
   * everything before it is history, and the count stays where the user put it.
   */
  forceStock?: boolean
}

export interface Item {
  id: string
  name: string
  emoji: string
  categoryId: CategoryId
  /** what one unit means, e.g. "squares", "cups", "rolls", "tanks" */
  unit: string
  /**
   * Whether this item also tracks predefined stock quantities (`"inventory"`)
   * or tracks consumption by schedule / usage alone (`"consumption"`).
   * Omitted only for legacy persisted items, which are inventory-tracked when
   * they carry a `baseline` event.
   */
  trackingMode?: "inventory" | "consumption"
  /** how many units a typical top-up buys when predefined quantities are enabled */
  packSize: number
  /** runway (in days) at or below which the item is considered low */
  lowRunwayDays: number
  /** epoch milliseconds — never burned before this date */
  createdAt: number
  archivedAt?: number
  /** free-form note shown on the detail screen */
  note?: string
}

export type RoutineFrequency =
  | { kind: "daily" }
  | { kind: "weekdays"; weekdays: number[] }
  | { kind: "interval"; everyDays: number }

export interface ConsumptionRoutine {
  id: string
  itemId: string
  frequency: RoutineFrequency
  hour: number
  minute: number
  quantity: number
  remindersEnabled: boolean
  enabled: boolean
  createdAt: number
  updatedAt: number
}

export type RoutineOccurrenceStatus = "pending" | "completed" | "skipped"

export interface RoutineOccurrence {
  id: string
  routineId: string
  itemId: string
  scheduledAt: number
  /** quantity captured when this occurrence was generated */
  quantity: number
  status: RoutineOccurrenceStatus
  snoozedUntil?: number
  completedAt?: number
  skippedAt?: number
}

/** How urgent an item is right now. */
export type RunwayStatus = "gone" | "low" | "ok" | "unknown"

/**
 * Everything the UI needs to know about one item, computed from its ledger.
 * Nothing here is stored; it is all derived.
 */
export interface Runway {
  itemId: string
  /** current units on hand, clamped at 0 */
  stock: number
  /** unclamped stock — negative means the ledger says you owe yourself a refill */
  rawStock: number
  /** units consumed per day (derived from active schedule when present, otherwise observed uses) */
  burnPerDay: number
  /** units per day expected by active schedules (0 when unscheduled) */
  scheduledBurnPerDay: number
  /** true when the item has an active consumption schedule */
  hasSchedule: boolean
  /** true when the item tracks optional predefined stock quantities */
  hasPredefinedStock: boolean
  /** default quantity per scheduled occurrence, when scheduled */
  scheduledQuantityPerUse?: number
  /** projected days until stock hits zero; Infinity when not burning or no predefined stock */
  daysLeft: number
  /** epoch ms of projected empty; undefined when there is no projection */
  projectedEmptyAt?: number
  status: RunwayStatus
  /** units used in the trailing window */
  usedInWindow: number
  /** number of consumption events in the trailing window */
  useCount: number
  /** average days between recent consumption events, when enough data exists */
  avgUseIntervalDays?: number
  /** days of history actually observed (denominator for burn) */
  observedDays: number
  /** number of times this item hit zero */
  runOutCount: number
  /** epoch ms of the most recent time it hit zero */
  lastRanOutAt?: number
  /** epoch ms of the most recent refill */
  lastRefillAt?: number
  /** epoch ms of the most recent logged use */
  lastUseAt?: number
  /** days between refills, averaged — your natural cadence */
  avgRefillIntervalDays?: number
  /** per-day unit usage for the trailing window, oldest first */
  dailyUse: DayBucket[]
  /** true when there is not enough history to trust the projection */
  isWarmingUp: boolean
}

export interface DayBucket {
  /** epoch ms at local midnight */
  at: number
  units: number
}
