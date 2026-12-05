import { clsx, type ClassValue } from "clsx";
import { differenceInDays, differenceInHours } from "date-fns";
import { twMerge } from "tailwind-merge";
export interface Skill {
  name: string;
  years: number;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const isValid = (date: Date) => !Number.isNaN(date.getTime());

export function formatDate(date: Date | string): string {
  const dateObj = typeof date === "string" ? new Date(date) : date;
  if (!isValid(dateObj)) return "Not specified";

  return dateObj.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC", // Ensures consistent formatting
  });
}

export function formatDateShort(date: Date | string): string {
  const dateObj = typeof date === "string" ? new Date(date) : date;
  if (!isValid(dateObj)) return "Not specified";

  return dateObj.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** The location text anyone may see: never the street address. */
export function areaLabel(job: {
  location_type: string | null;
  area: string | null;
}): string {
  if (job.location_type === "remote") return "Remote";
  if (job.location_type === "hybrid") {
    return job.area ? `Hybrid · ${job.area}` : "Hybrid";
  }
  return job.area || "On-site";
}

// For "time ago" display - Client-side only to prevent hydration issues
export function getTimeAgo(createdAt: string | Date): string {
  const now = new Date();
  const created = new Date(createdAt);
  if (!isValid(created)) return "";

  const hoursDiff = differenceInHours(now, created);

  if (hoursDiff < 1) {
    return "Just now";
  } else if (hoursDiff < 24) {
    return `${hoursDiff}h ago`;
  } else {
    const daysDiff = differenceInDays(now, created);
    return `${daysDiff}d ago`;
  }
}

export function getExperienceLevel(skills: Skill[]): string {
  if (skills.length === 0) return "Beginner";

  const avgYears =
    skills.reduce((sum, skill) => sum + skill.years, 0) / skills.length;

  if (avgYears >= 5) return "Expert";
  if (avgYears >= 3) return "Advanced";
  if (avgYears >= 1) return "Intermediate";
  return "Beginner";
}
