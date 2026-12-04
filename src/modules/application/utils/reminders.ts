/** When each reminder is due. No database here: server and tests share it. */
import { REVIEW_DAYS } from "./engagement";

/** How long before reviewing closes the reminder is sent. */
export const REVIEW_REMINDER_DAYS = 3;
/** Older than this, a missed reminder is no longer worth sending. */
export const BACKLOG_DAYS = 7;
/** Keeps one run within the mail server's limits and the function's time. */
export const REMINDERS_PER_RUN = 50;

const DAY = 24 * 60 * 60 * 1000;

const plus = (now: Date, days: number) => new Date(now.getTime() + days * DAY);
const day = (moment: Date) => moment.toISOString().slice(0, 10);

/**
 * The daily job runs in the early evening for the site's users, when their date
 * and the UTC date are still the same.
 */
export function reminderWindows(now: Date) {
  return {
    tomorrow: day(plus(now, 1)),
    /** End dates that have just passed */
    ended: { from: day(plus(now, -BACKLOG_DAYS)), before: day(now) },
    /** Completions whose reviews close within the next few days */
    reviews: {
      completedAfter: plus(now, -REVIEW_DAYS),
      completedBefore: plus(now, REVIEW_REMINDER_DAYS - REVIEW_DAYS),
    },
  };
}
