import { currentDay } from "@/lib/dates";

export type JobStatus = "active" | "closed" | "completed" | "expired";

export function getJobStatus(
  expiresAt: string | null,
  endDate: string | null,
  acceptedCount: number,
  isActive: boolean | null = true,
  /** Accepted workers whose work is not yet completed */
  workingCount?: number
): JobStatus {
  const today = currentDay();
  const takesApplications =
    isActive !== false && !!expiresAt && expiresAt >= today;

  // Completed once everyone accepted has finished. Without that knowledge, once
  // the work dates have passed
  const finished =
    workingCount === undefined
      ? !!endDate && endDate < today
      : workingCount === 0;
  if (!takesApplications && finished && acceptedCount > 0) return "completed";

  // Stopped by the owner
  if (isActive === false) return "closed";

  // Open through the whole of its deadline day
  return takesApplications ? "active" : "expired";
}

export function isWithinDays(date: string | Date, days: number): boolean {
  return new Date(date).getTime() - Date.now() < days * 24 * 60 * 60 * 1000;
}

const APPLICATION_LABELS = [
  "applied",
  "accepted",
  "in progress",
  "work ended",
  "awaiting confirmation",
  "completed",
  "rejected",
  "cancelled",
  "withdrawn",
  "unknown",
] as const;

type ApplicationLabel = (typeof APPLICATION_LABELS)[number];

const isLabel = (status: string): status is ApplicationLabel =>
  (APPLICATION_LABELS as readonly string[]).includes(status);

/** How an application is labelled: accepted work follows the job's dates. */
export function getApplicationLabel(
  status: string,
  start_date: string | Date,
  end_date: string | Date,
  awaitingConfirmation = false
): ApplicationLabel {
  if (status !== "accepted") return isLabel(status) ? status : "unknown";
  const today = currentDay();
  if (awaitingConfirmation) return "awaiting confirmation";
  if (String(start_date) > today) return "accepted";
  return String(end_date) >= today ? "in progress" : "work ended";
}
