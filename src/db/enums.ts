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

export const JOB_TYPES = ["One-time", "Recurring", "Project-based"] as const;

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
  "withdrawn",
] as const;

/** The two sides of an application. */
export type Party = "worker" | "employer";
/** Who ended accepted work: a side, or a moderator suspending an account. */
export type CancelledBy = Party | "platform";

export type Day = (typeof DAYS)[number];
export type JobCategory = (typeof JOB_CATEGORIES)[number];

export const NOTIFICATION_TYPES = [
  "application_received",
  "application_accepted",
  "application_rejected",
  "application_restored",
  "job_changed",
  "job_removed",
  "application_withdrawn",
  "application_cancelled",
  "completion_requested",
  "completion_confirmed",
  "completion_disputed",
  "work_completed",
  "review_received",
  "review_visible",
  "message_received",
  "application_closed",
  "job_hidden",
  "job_restored",
  "review_removed",
  "account_restored",
  "report_filed",
  "report_closed",
  "appeal_filed",
  "reminder",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const REPORT_TARGETS = ["job", "user", "message", "review"] as const;
export type ReportTarget = (typeof REPORT_TARGETS)[number];

export const REPORT_REASONS = [
  "Spam or scam",
  "Offensive or abusive",
  "Unsafe or illegal",
  "Misleading information",
  "Something else",
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ["open", "resolved", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const ADMIN_ACTIONS = [
  "hide_job",
  "restore_job",
  "ban_user",
  "unban_user",
  "remove_review",
  "resolve_report",
  "dismiss_report",
  "uphold_ban",
] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

export type AppealOutcome = "lifted" | "upheld";
