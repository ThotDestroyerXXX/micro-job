/** How stored values read on screen. */
import type { LOCATION_TYPES } from "@/db/enums";
import type { JobStatus } from "./job-status";

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  active: "Open",
  closed: "Closed",
  completed: "Completed",
  expired: "Expired",
};

export const WORKPLACE_LABELS: Record<
  (typeof LOCATION_TYPES)[number],
  string
> = {
  remote: "Remote",
  "on-site": "On-site",
  hybrid: "Hybrid",
};
