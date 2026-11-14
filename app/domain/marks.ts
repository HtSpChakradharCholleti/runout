/**
 * The marks a new item can be given.
 *
 * A curated row rather than the system emoji keyboard: these cover the everyday
 * shelf, and a scannable row of twenty beats searching two thousand glyphs for
 * the one that means "dish soap". Sits next to `CATEGORIES` in `seed.ts`, which
 * follows the same reasoning for the coarser grouping.
 */
export const MARKS = [
  "☕",
  "🫖",
  "🥛",
  "🍳",
  "🧴",
  "🧻",
  "🧼",
  "🧽",
  "🪒",
  "💊",
  "🧺",
  "🗑️",
  "🔋",
  "💡",
  "🖨️",
  "🚗",
  "🌬️",
  "💧",
  "🪥",
  "📦",
] as const

/** Neutral box — the "I'll sort out the icon later" default. */
export const MARK_FALLBACK = "📦"
