/**
 * How a job's days compare with the weekdays someone is free, and which jobs
 * suit an experience level. No database here: pages, server and tests share it.
 * The same day rule is written in SQL in `server/availability.ts`.
 */
import { DAYS, Day, EXPERIENCE_LEVELS } from "@/db/enums";

const DAY_MS = 24 * 60 * 60 * 1000;

const midnight = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** The weekday of a calendar date written "yyyy-MM-dd". */
export function weekdayOf(date: string): Day {
  // DAYS starts on Monday; JavaScript counts from Sunday
  return DAYS[(new Date(midnight(date)).getUTCDay() + 6) % 7];
}

/**
 * The weekdays a job takes. A recurring job lists them; any other job takes the
 * weekdays between its dates, which is all seven from a week on.
 */
export function jobDays(job: {
  job_type: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule?: { day: Day }[] | null;
}): Day[] {
  if (job.job_type === "Recurring") {
    return DAYS.filter((day) => job.schedule?.some((slot) => slot.day === day));
  }
  if (!job.start_date) return [];
  const start = midnight(job.start_date);
  const end = job.end_date ? midnight(job.end_date) : start;
  const length = Math.min(Math.max(0, (end - start) / DAY_MS) + 1, 7);
  const taken = Array.from({ length }, (_, index) =>
    weekdayOf(new Date(start + index * DAY_MS).toISOString().slice(0, 10))
  );
  return DAYS.filter((day) => taken.includes(day));
}

export interface AvailabilityRow {
  day_of_week: Day;
  isBusy: boolean | null;
}

export const freeDays = (rows: AvailabilityRow[]) =>
  rows.filter((row) => row.isBusy === false).map((row) => row.day_of_week);

/**
 * How many of the job's days someone is free. Null when that cannot be said:
 * they never set their availability, or the job has no days.
 */
export function availabilityFit(days: Day[], rows: AvailabilityRow[]) {
  if (rows.length === 0 || days.length === 0) return null;
  const free = freeDays(rows);
  const matching = days.filter((day) => free.includes(day)).length;
  return { free: matching, total: days.length, fits: matching === days.length };
}

export type Fit = NonNullable<ReturnType<typeof availabilityFit>>;

export const fitCount = ({ free, total }: Fit) =>
  `${free} of ${total} job day${total === 1 ? "" : "s"}`;

/** The levels a person can say they have, lowest first. */
export const MY_LEVELS = ["Entry Level", "Intermediate", "Expert"] as const;
export type MyLevel = (typeof MY_LEVELS)[number];

/** The job requirements someone of this level meets. */
export function levelsUpTo(
  level: MyLevel
): (typeof EXPERIENCE_LEVELS)[number][] {
  return [...MY_LEVELS.slice(0, MY_LEVELS.indexOf(level) + 1), "Any Level"];
}

/** What an employer reads about an applicant. */
export function describeFit(fit: Fit | null) {
  if (!fit) return "Availability not given";
  return fit.fits ? "Free on all job days" : `Free ${fitCount(fit)}`;
}
