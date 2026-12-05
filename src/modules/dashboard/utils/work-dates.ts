/**
 * The calendar days accepted work falls on. Days are written "yyyy-MM-dd" and
 * compare as strings. No database here.
 */
import type { Day } from "@/db/enums";
import { currentDay } from "@/lib/dates";
import { jobDays, weekdayOf } from "@/modules/job/utils/availability";

const DAY_MS = 24 * 60 * 60 * 1000;
/** No job is followed further than this. */
const MOST_DAYS = 366;

const midnight = (day: string) => Date.parse(`${day}T00:00:00Z`);
const dayAt = (time: number) => new Date(time).toISOString().slice(0, 10);

export const shiftDay = (day: string, by: number) =>
  dayAt(midnight(day) + by * DAY_MS);

export interface ScheduledJob {
  job_type: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule?: { day: Day; startTime?: unknown }[] | null;
}

/**
 * Every day a job is worked on, from `from` onwards. A recurring job works its
 * scheduled weekdays only; any other job works each day between its dates.
 */
export function workDates(job: ScheduledJob, from?: string): string[] {
  if (!job.start_date) return [];
  const first = from && from > job.start_date ? from : job.start_date;
  const last = job.end_date ?? job.start_date;
  if (last < first) return [];

  const length = Math.min(
    (midnight(last) - midnight(first)) / DAY_MS + 1,
    MOST_DAYS
  );
  const days = Array.from({ length }, (_, index) => shiftDay(first, index));
  if (job.job_type !== "Recurring") return days;
  const weekdays = jobDays(job);
  return days.filter((day) => weekdays.includes(weekdayOf(day)));
}

/**
 * The next day of a job, and when it starts then. The day is null once the work
 * is over.
 */
export function nextWork(job: ScheduledJob, now = new Date()) {
  // "Today" in UTC is the closest guess at the visitor's own day. The server's
  // today, a little behind, keeps a day that has not ended everywhere
  const lenient = currentDay(now);
  const dates = workDates(job, lenient);
  const today = now.toISOString().slice(0, 10);
  const date = dates.find((day) => day >= today) ?? dates[0] ?? null;

  const slot =
    job.job_type === "Recurring" && date
      ? job.schedule?.find((item) => item.day === weekdayOf(date))
      : job.schedule?.[0];
  return { date, time: slot?.startTime ? String(slot.startTime) : null };
}
