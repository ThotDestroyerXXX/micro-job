/**
 * The values of the database enums. This file has no imports, so browser code
 * can use these lists without downloading Drizzle and the table definitions.
 */
export const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const JOB_TYPES = [
  "One-time",
  "Recurring",
  "Hourly",
  "Fixed Price",
  "Project-based",
] as const;

export const LOCATION_TYPES = ["remote", "on-site", "hybrid"] as const;

export const EXPERIENCE_LEVELS = [
  "Entry Level",
  "Intermediate",
  "Expert",
  "Any Level",
] as const;

export const PAYMENT_TYPES = [
  "Hourly",
  "Fixed Price",
  "Commission-based",
] as const;

export const PAYMENT_METHODS = [
  "Cash",
  "Bank Transfer",
  "PayPal",
  "Digital Wallet",
  "Platform Wallet",
] as const;

export const JOB_CATEGORIES = [
  "Delivery & Transportation",
  "Cleaning & Maintenance",
  "Tutoring & Education",
  "Pet Care",
  "Moving & Packing",
  "Data Entry & Admin",
  "Handyman & Repairs",
  "Cooking & Catering",
  "Photography & Design",
  "Other",
] as const;

export const APPLICATION_STATUSES = [
  "applied",
  "accepted",
  "in progress",
  "completed",
  "cancelled",
  "rejected",
] as const;

export type Day = (typeof DAYS)[number];
export type JobCategory = (typeof JOB_CATEGORIES)[number];

export const NOTIFICATION_TYPES = [
  "application_received",
  "application_accepted",
  "application_rejected",
  "application_restored",
  "job_changed",
  "job_removed",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
