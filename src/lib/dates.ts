/**
 * Job dates (start, end, deadline) are calendar days written "yyyy-MM-dd".
 * They have no time or timezone, so two of them compare as plain strings.
 */
import { format } from "date-fns";

const TWELVE_HOURS = 12 * 60 * 60 * 1000;

/** The calendar day a user picked, taken from their own clock. */
export function toDateString(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

/**
 * The server's "today": the date in the world's last timezone (UTC-12).
 * A deadline day therefore stays open until it has ended everywhere.
 */
export function currentDay(now: Date = new Date()): string {
  return new Date(now.getTime() - TWELVE_HOURS).toISOString().slice(0, 10);
}

/** For a date chosen in a picker, shown in the user's own timezone. */
export function formatPickedDate(date: Date): string {
  return format(date, "MMM d, yyyy");
}
