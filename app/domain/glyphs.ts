import type { ComponentProps } from "react"
import type MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons"

import type { CategoryId, LedgerEvent } from "./types"

/**
 * Every icon name RunOut can ask for.
 *
 * Derived from the component's own prop type rather than hand-written, so a typo
 * is a compile error instead of a blank square on the screen. This is the only
 * module that imports the icon library's *type* — everything else speaks `Gly`
 * and stays free of the dependency.
 */
export type Gly = ComponentProps<typeof MaterialCommunityIcons>["name"]

/**
 * The fixed icon for each shelf category.
 *
 * Lives in `domain` next to `CATEGORIES` rather than in the component layer so a
 * category and its picture are edited in one place. Chosen per category, not
 * derived from the label, because the mapping is meaning, not text: `fridge` for
 * Kitchen reads faster than a generic utensils glyph, and `car` needs no
 * explanation at any size.
 */
export const CATEGORY_GLYPH: Record<CategoryId, Gly> = {
  coffee: "coffee",
  kitchen: "fridge",
  bathroom: "spray",
  home: "home-variant",
  tech: "power-plug",
  health: "pill",
  car: "car",
  other: "package-variant-closed",
}

/**
 * The picture for each kind of ledger event.
 *
 * The ledger's three event kinds are the app's whole vocabulary — a starting
 * count, a top-up, a use — and naming them is not enough to scan a list by.
 * `baseline` is a circle rather than an arrow because it is not a change: it is
 * where the count began, and an arrow would read as a refill that never happened.
 */
export const LEDGER_GLYPH: Record<LedgerEvent["kind"], Gly> = {
  baseline: "circle-outline",
  refill: "plus-circle",
  use: "minus-circle",
}

/**
 * The mark above an empty screen, keyed by what the screen is empty *of*.
 *
 * One sad-face image for every empty state — which is what the boilerplate shipped
 * — makes an empty shelf, an empty history and an empty schedule look like the same
 * problem. They are three situations with three different next actions, so they
 * should not look alike.
 */
export const EMPTY_STATE_GLYPH = {
  items: "bookshelf",
  history: "clipboard-text-outline",
  schedule: "calendar-clock",
} as const satisfies Record<string, Gly>

export type EmptySubject = keyof typeof EMPTY_STATE_GLYPH

/** the reminder surfaces: one glyph for the concept, one for the muted state */
export const BELL_GLYPH: Gly = "bell-outline"
export const BELL_MUTED_GLYPH: Gly = "bell-off-outline"
