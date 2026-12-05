/** Things that happen because time has passed. */
import { and, eq, isNotNull, isNull, lt, lte, or } from "drizzle-orm";
import db from "@/db";
import { apiUsage, job, job_application } from "@/db/schema";
import { notify } from "@/modules/notification/server/notify";
import { cleanUpUploads } from "@/modules/photo/server/photos";
import {
  completionStandsAt,
  RESPONSE_DAYS,
  REVIEW_DAYS,
} from "../utils/engagement";
import { Recipient, reviewVisible, workCompleted } from "./events";
import { sendReminders } from "./reminders";

const DAY = 24 * 60 * 60 * 1000;

const jobRef = { id: job.id, title: job.title, userId: job.userId };

/** Whose requests to look at; everyone's when nothing is given. */
export interface Scope {
  applicationId?: string;
  /** Either side */
  userId?: string;
}

const within = ({ applicationId, userId }: Scope) =>
  and(
    applicationId ? eq(job_application.id, applicationId) : undefined,
    userId
      ? or(eq(job_application.userId, userId), eq(job.userId, userId))
      : undefined
  );

const worker = (userId: string): Recipient => ({ userId, role: "worker" });
const employer = (userId: string): Recipient => ({ userId, role: "employer" });

/**
 * Completes the work whose completion request went unanswered for too long.
 * Safe to run any number of times: pages run it for their own user, and the
 * daily job runs it for everyone.
 */
export async function settleCompletions(scope: Scope = {}, now = new Date()) {
  const due = await db
    .select({
      id: job_application.id,
      workerId: job_application.userId,
      requestedAt: job_application.completion_requested_at,
      endDate: job.end_date,
      job: jobRef,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(
        within(scope),
        eq(job_application.status, "accepted"),
        lte(
          job_application.completion_requested_at,
          new Date(now.getTime() - RESPONSE_DAYS * DAY)
        )
      )
    );

  const events = [];
  let completed = 0;
  for (const item of due) {
    const standsAt = completionStandsAt(item.requestedAt!, item.endDate);
    if (standsAt > now) continue;
    // Only one of several simultaneous runs gets the row back
    const changed = await db
      .update(job_application)
      .set({ status: "completed", completed_at: standsAt, updated_at: now })
      .where(
        and(
          eq(job_application.id, item.id),
          eq(job_application.status, "accepted"),
          isNotNull(job_application.completion_requested_at)
        )
      )
      .returning({ id: job_application.id });
    if (changed.length === 0) continue;
    completed += 1;
    events.push(
      workCompleted(item.job, worker(item.workerId)),
      workCompleted(item.job, employer(item.job.userId))
    );
  }
  await notify(events);
  return completed;
}

/** Tells people when a review nobody answered can finally be read. */
async function announceReviews(now: Date) {
  const closed = await db
    .update(job_application)
    .set({ reviews_announced_at: now })
    .where(
      and(
        eq(job_application.status, "completed"),
        isNull(job_application.reviews_announced_at),
        lt(
          job_application.completed_at,
          new Date(now.getTime() - REVIEW_DAYS * DAY)
        ),
        or(
          isNotNull(job_application.employer_rating),
          isNotNull(job_application.worker_rating)
        )
      )
    )
    .returning({
      jobId: job_application.jobId,
      workerId: job_application.userId,
      byEmployer: job_application.employer_rating,
      byWorker: job_application.worker_rating,
    });

  const events = [];
  for (const item of closed) {
    const [ref] = await db
      .select(jobRef)
      .from(job)
      .where(eq(job.id, item.jobId));
    if (item.byEmployer !== null) {
      events.push(reviewVisible(ref, worker(item.workerId)));
    }
    if (item.byWorker !== null) {
      events.push(reviewVisible(ref, employer(ref.userId)));
    }
  }
  await notify(events);
  return closed.length;
}

/** The once-a-day housekeeping. */
export async function runDailyTasks(now = new Date()) {
  const completed = await settleCompletions({}, now);
  const announced = await announceReviews(now);
  const reminded = await sendReminders(now);
  const cleared = await cleanUpUploads(now);
  // Counters older than the longest window are of no further use
  await db
    .delete(apiUsage)
    .where(lt(apiUsage.windowStart, now.getTime() - 2 * DAY));
  return { completed, announced, reminded, cleared };
}
