import { currentDay } from "@/lib/dates";

export type JobStatus = "active" | "closed" | "completed" | "expired";

export interface JobStatusInfo {
  status: JobStatus;
  color: string;
}

export function getJobStatus(
  expiresAt: string | null,
  endDate: string | null,
  acceptedCount: number,
  isActive: boolean | null = true,
  /** Accepted workers whose work is not yet completed */
  workingCount?: number
): JobStatusInfo {
  const today = currentDay();
  const takesApplications =
    isActive !== false && !!expiresAt && expiresAt >= today;

  // Completed once everyone accepted has finished. Without that knowledge, once
  // the work dates have passed
  const finished =
    workingCount === undefined
      ? !!endDate && endDate < today
      : workingCount === 0;
  if (!takesApplications && finished && acceptedCount > 0) {
    return {
      status: "completed",
      color: "bg-blue-100 text-blue-800 border-blue-200",
    };
  }

  // Stopped by the owner
  if (isActive === false) {
    return {
      status: "closed",
      color: "bg-gray-100 text-gray-800 border-gray-200",
    };
  }

  // Open through the whole of its deadline day
  if (takesApplications) {
    return {
      status: "active",
      color: "bg-green-100 text-green-800 border-green-200",
    };
  }

  if (acceptedCount <= 0) {
    return {
      status: "expired",
      color: "bg-red-100 text-red-800 border-red-200",
    };
  }

  // Deadline passed, accepted workers still busy
  return {
    status: "expired",
    color: "bg-gray-100 text-gray-800 border-gray-200",
  };
}

export function isWithinDays(date: string | Date, days: number): boolean {
  return new Date(date).getTime() - Date.now() < days * 24 * 60 * 60 * 1000;
}

export function getStatusIcon(status: JobStatus) {
  switch (status) {
    case "active":
      return "🟢";
    case "closed":
      return "⏸️";
    case "completed":
      return "✅";
    case "expired":
      return "⏰";
    default:
      return "⚪";
  }
}

const APPLICATION_COLORS = {
  applied: "bg-blue-100 text-blue-800",
  accepted: "bg-green-100 text-green-800",
  "in progress": "bg-yellow-100 text-yellow-800",
  "work ended": "bg-orange-100 text-orange-800",
  "awaiting confirmation": "bg-orange-100 text-orange-800",
  completed: "bg-purple-100 text-purple-800",
  rejected: "bg-red-100 text-red-800",
  cancelled: "bg-red-100 text-red-800",
  withdrawn: "bg-gray-100 text-gray-800",
  unknown: "bg-gray-100 text-gray-800",
};

type ApplicationLabel = keyof typeof APPLICATION_COLORS;

/** How an application is labelled: accepted work follows the job's dates. */
export function getApplicationStatusColor(
  status: string,
  start_date: string | Date,
  end_date: string | Date,
  awaitingConfirmation = false
) {
  let label: ApplicationLabel =
    status in APPLICATION_COLORS ? (status as ApplicationLabel) : "unknown";
  if (status === "accepted") {
    const today = currentDay();
    if (awaitingConfirmation) label = "awaiting confirmation";
    else if (String(start_date) > today) label = "accepted";
    else if (String(end_date) >= today) label = "in progress";
    else label = "work ended";
  }
  return { status: label, color: APPLICATION_COLORS[label] };
}
