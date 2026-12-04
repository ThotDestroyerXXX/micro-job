import { currentDay } from "@/lib/dates";

/** Application statuses that occupy one of a job's positions. */
export const FILLED_STATUSES = [
  "accepted",
  "in progress",
  "completed",
] as const;

export type ClosedReason = "removed" | "inactive" | "expired" | "filled";

export const CLOSED_MESSAGES: Record<ClosedReason, string> = {
  removed: "This job is not available.",
  inactive: "This job is no longer accepting applications.",
  expired: "The application deadline for this job has passed.",
  filled: "All positions for this job are already filled.",
};

export const CLOSED_LABELS: Record<ClosedReason, string> = {
  removed: "Not Available",
  inactive: "Applications Closed",
  expired: "Deadline Passed",
  filled: "Position Filled",
};

/** Why a job takes no new applications, or null while it is open. */
export function getClosedReason(
  job: {
    hidden_at?: Date | null;
    is_active: boolean | null;
    expires_at: string | null;
    workers_needed: number | null;
  },
  filledPositions: number
): ClosedReason | null {
  if (job.hidden_at) return "removed";
  if (job.is_active === false) return "inactive";
  if (!job.expires_at || job.expires_at < currentDay()) return "expired";
  if (filledPositions >= (job.workers_needed ?? 1)) return "filled";
  return null;
}
