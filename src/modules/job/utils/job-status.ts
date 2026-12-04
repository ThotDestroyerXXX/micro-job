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
  isActive: boolean | null = true
): JobStatusInfo {
  const today = currentDay();
  const takesApplications =
    isActive !== false && !!expiresAt && expiresAt >= today;

  // Completed once the work has ended and someone was accepted
  if (!takesApplications && endDate && endDate < today && acceptedCount > 0) {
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

export const getApplicationStatusColor = (
  status: string,
  start_date: string | Date,
  end_date: string | Date
) => {
  if (status === "applied") {
    return { status: "applied", color: "bg-blue-100 text-blue-800" };
  }
  if (status === "rejected") {
    return { status: "rejected", color: "bg-red-100 text-red-800" };
  }
  if (status === "accepted") {
    const today = currentDay();
    if (String(start_date) > today) {
      return { status: "accepted", color: "bg-green-100 text-green-800" };
    }
    if (String(end_date) >= today) {
      return { status: "in progress", color: "bg-yellow-100 text-yellow-800" };
    }
    return { status: "completed", color: "bg-purple-100 text-purple-800" };
  }
  return { status: "unknown", color: "bg-gray-100 text-gray-800" };
};
