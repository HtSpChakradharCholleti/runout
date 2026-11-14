import { format } from "date-fns/format"
import { isToday } from "date-fns/isToday"
import { isYesterday } from "date-fns/isYesterday"

/**
 * Short, locale-free date phrasing for the places where RunOut has to name a day.
 *
 * `formatDate` goes through date-fns' locale table, which is correct for full
 * "Sep 15, 2026" dates but wrong for the terse chips and ledger rows here —
 * those are read dozens of times per session, and "Today / Yesterday / Sep 12"
 * is the vocabulary the rest of the UI already uses.
 */
export function formatRelativeDay(ts: number): string {
  if (isToday(ts)) return "Today"
  if (isYesterday(ts)) return "Yesterday"
  // A year-old entry needs the year or it reads as a mistake.
  return format(new Date(ts), isThisYear(ts) ? "MMM d" : "MMM d, yyyy")
}

/** Clock half of a ledger row — "7:42 PM". */
export function formatClock(ts: number): string {
  return format(new Date(ts), "h:mm a")
}

export function isThisYear(ts: number): boolean {
  return new Date(ts).getFullYear() === new Date().getFullYear()
}
