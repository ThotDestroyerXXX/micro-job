/** The wording of notifications about work: finishing, cancelling, reviews. */
import type { Party } from "@/db/enums";
import { formatDateShort } from "@/lib/utils";
import type {
  Actor,
  NotificationEvent,
} from "@/modules/notification/server/notify";

interface JobRef {
  id: string;
  title: string | null;
  userId: string;
}

/** Who is told, and in which role. */
export interface Recipient {
  userId: string;
  role: Party;
}

const name = (job: JobRef) => job.title ?? "a job";

/** A member, or words such as "A moderator" that name nobody. */
type Who = Actor | string;

/** A text that begins with who did it. */
const saying = (who: Who, rest: string) =>
  typeof who === "string"
    ? { body: `${who} ${rest}` }
    : { body: `${who.name} ${rest}`, actor: who };

/** Each side manages the work from its own page. */
const about = (
  job: JobRef,
  { userId, role }: Recipient,
  rest: Pick<NotificationEvent, "type" | "title" | "body" | "actor">
): NotificationEvent => ({
  userId,
  link:
    role === "worker" ? "/applications" : `/job/manage-applications/${job.id}`,
  ...rest,
});

export const applicationWithdrawn = (job: JobRef, worker: Who) =>
  about(
    job,
    { userId: job.userId, role: "employer" },
    {
      type: "application_withdrawn",
      title: `Application withdrawn: ${name(job)}`,
      ...saying(worker, "withdrew their application."),
    }
  );

export const applicationCancelled = (
  job: JobRef,
  to: Recipient,
  by: Who,
  reason: string
) =>
  about(job, to, {
    type: "application_cancelled",
    title: `Work cancelled: ${name(job)}`,
    ...saying(by, `cancelled. Reason: ${reason}`),
  });

export const completionRequested = (
  job: JobRef,
  to: Recipient,
  by: Who,
  amount: number,
  standsAt: Date
) =>
  about(job, to, {
    type: "completion_requested",
    title: `Confirm the work is done: ${name(job)}`,
    ...saying(
      by,
      `marked the work as done, for $${amount.toFixed(2)}. Without an answer this stands on ${formatDateShort(standsAt)}.`
    ),
  });

export const completionConfirmed = (job: JobRef, to: Recipient) =>
  about(job, to, {
    type: "completion_confirmed",
    title: `Work confirmed: ${name(job)}`,
    body: "The work is complete. You can now leave a review.",
  });

export const completionDisputed = (
  job: JobRef,
  to: Recipient,
  by: Who,
  reason: string
) =>
  about(job, to, {
    type: "completion_disputed",
    title: `Not done yet: ${name(job)}`,
    ...saying(by, `says the work is not done. Reason: ${reason}`),
  });

export const workCompleted = (job: JobRef, to: Recipient) =>
  about(job, to, {
    type: "work_completed",
    title: `Work completed: ${name(job)}`,
    body: "The completion request was not answered in time, so it stands. You can now leave a review.",
  });

export const reviewReceived = (job: JobRef, to: Recipient) =>
  about(job, to, {
    type: "review_received",
    title: `You were reviewed: ${name(job)}`,
    body: "Write your own review to read it. Otherwise it appears when reviewing closes.",
  });

export const reviewVisible = (job: JobRef, to: Recipient) =>
  about(job, to, {
    type: "review_visible",
    title: `A review of you is ready: ${name(job)}`,
    body: "You can read it now.",
  });

export const reviewRemoved = (job: JobRef, author: Recipient) =>
  about(job, author, {
    type: "review_removed",
    title: `Your review was removed: ${name(job)}`,
    body: "A moderator removed the review you wrote. It cannot be replaced.",
  });
