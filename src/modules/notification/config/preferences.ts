/**
 * Which notifications are also emailed, and which switch turns each off. No
 * database here: settings page, server and tests share it.
 */
import type { NotificationType } from "@/db/enums";

export const EMAIL_GROUPS = [
  "applications",
  "work",
  "reviews",
  "reminders",
  "moderation",
] as const;
export type EmailGroup = (typeof EMAIL_GROUPS)[number];

export const GROUP_LABELS: Record<
  EmailGroup,
  { label: string; description: string }
> = {
  applications: {
    label: "Applications",
    description: "Received, accepted, not accepted and back under review",
  },
  work: {
    label: "Jobs and work",
    description:
      "Changed or removed jobs, cancellations and requests to confirm",
  },
  reviews: {
    label: "Reviews",
    description: "When you are reviewed and when you can read it",
  },
  reminders: {
    label: "Reminders",
    description: "Work starting, work to mark done and reviews about to close",
  },
  moderation: {
    label: "Moderation alerts",
    description: "New reports and appeals",
  },
};

/** "always" is about the account itself and cannot be switched off. */
const EMAILED: Partial<Record<NotificationType, EmailGroup | "always">> = {
  application_received: "applications",
  application_accepted: "applications",
  application_rejected: "applications",
  application_restored: "applications",
  job_changed: "work",
  job_removed: "work",
  application_cancelled: "work",
  completion_requested: "work",
  review_received: "reviews",
  review_visible: "reviews",
  reminder: "reminders",
  report_filed: "moderation",
  appeal_filed: "moderation",
  account_restored: "always",
};

/** Undefined for what only ever shows under the bell. */
export const emailGroup = (type: NotificationType) => EMAILED[type];
