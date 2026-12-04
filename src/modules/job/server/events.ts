/** The wording of every notification about a job. */
import type { NotificationEvent } from "@/modules/notification/server/notify";

interface JobRef {
  id: string;
  title: string | null;
  userId: string;
}

const name = (job: JobRef) => job.title ?? "a job";
const jobPage = (job: JobRef) => `/job/${job.id}`;

export const applicationReceived = (
  job: JobRef,
  applicant: string
): NotificationEvent => ({
  userId: job.userId,
  type: "application_received",
  title: `New application: ${name(job)}`,
  body: `${applicant} applied to your job.`,
  link: `/job/manage-applications/${job.id}`,
});

export const applicationAccepted = (
  job: JobRef,
  userId: string
): NotificationEvent => ({
  userId,
  type: "application_accepted",
  title: `You were accepted: ${name(job)}`,
  body: "Open the job to see the exact address.",
  link: jobPage(job),
});

export const applicationRejected = (
  job: JobRef,
  userId: string,
  reason: "declined" | "filled"
): NotificationEvent => ({
  userId,
  type: "application_rejected",
  title: `Application not accepted: ${name(job)}`,
  body:
    reason === "filled"
      ? "All positions for this job have been filled."
      : "The employer did not accept your application.",
  link: jobPage(job),
});

export const applicationRestored = (
  job: JobRef,
  userId: string
): NotificationEvent => ({
  userId,
  type: "application_restored",
  title: `Back under review: ${name(job)}`,
  body: "A position opened up, so your application is pending again.",
  link: jobPage(job),
});

export const jobChanged = (
  job: JobRef,
  userId: string,
  changes: string[],
  skipEmail: boolean
): NotificationEvent => ({
  userId,
  type: "job_changed",
  title: `Job updated: ${name(job)}`,
  body: `The employer changed the ${new Intl.ListFormat("en").format(changes)}. Check that the job still suits you.`,
  link: jobPage(job),
  skipEmail,
});

export const jobRemoved = (job: JobRef, userId: string): NotificationEvent => ({
  userId,
  type: "job_removed",
  title: `Job removed: ${name(job)}`,
  body: "The employer removed this job, so your application was closed.",
  // The job's own page is gone
  link: "/job",
});
