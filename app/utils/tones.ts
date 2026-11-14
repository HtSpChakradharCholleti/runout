import type { RunwayStatus } from "@/domain/types"
import type { Colors } from "@/theme/types"

/**
 * Maps a runway status onto the theme's signal colors in one place.
 *
 * Every gauge, chip, and badge resolves through this so a status can never be
 * rendered in a color that disagrees with another rendering of the same status.
 */
export interface Tone {
  /** high-emphasis color — text, borders, gauge fill */
  color: string
  /** low-emphasis fill — chip backgrounds, section washes */
  soft: string
}

export function toneFor(status: RunwayStatus, colors: Colors): Tone {
  switch (status) {
    case "gone":
      return { color: colors.runwayGone, soft: colors.runwayGoneSoft }
    case "low":
      return { color: colors.runwayLow, soft: colors.runwayLowSoft }
    case "ok":
      return { color: colors.runwayOk, soft: colors.runwayOkSoft }
    default:
      return { color: colors.runwayUnknown, soft: colors.runwayUnknownSoft }
  }
}

/** Statuses that should interrupt the user rather than sit quietly in a list. */
export const URGENT_STATUSES: RunwayStatus[] = ["gone", "low"]

export function isUrgent(status: RunwayStatus): boolean {
  return URGENT_STATUSES.includes(status)
}
