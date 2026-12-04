/** Posting a job, and everything its owner can do with it afterwards. */
import { randomUUID } from "node:crypto";
import { and, eq, isNotNull } from "drizzle-orm";
import { time } from "drizzle-orm/pg-core";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import db from "@/db";
import { job, job_application } from "@/db/schema";
import { withinLimit } from "@/db/usage-limit";
import { currentDay } from "@/lib/dates";
import { notify } from "@/modules/notification/server/notify";
import {
  deleteUnusedPhotos,
  jobPhotos,
  replaceJobPhotos,
  resolveJobPhotos,
} from "@/modules/photo/server/photos";
import type { jobInputSchema, JobUpdate } from "../config/job.config";
import { weekdayOf } from "../utils/availability";
import { changedTerms, JobTerms } from "../utils/job-terms";
import { countFilledPositions, isNotDeleted } from "./access";
import {
  lockJob,
  rejectPending,
  restoreAutoRejected,
  Transaction,
} from "./applications";
import {
  applicationRejected,
  applicationRestored,
  jobChanged,
  jobRemoved,
} from "./events";

const DAY = 24 * 60 * 60 * 1000;
// Editing again and again must not flood applicants' inboxes
const CHANGE_EMAILS_PER_DAY = 3;

type NewJob = z.infer<typeof jobInputSchema>;
type Terms = NonNullable<JobUpdate["terms"]>;

const notFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "Job not found." });
const conflict = (message: string) =>
  new TRPCError({ code: "CONFLICT", message });

/**
 * A recurring job keeps its weekly slots. Any other job has one set of working
 * hours, on the weekday it starts, so that the two can never disagree.
 */
function keptSlots({ job_type, schedule, start_date }: Terms) {
  if (job_type === "Recurring") return schedule;
  const day = weekdayOf(start_date);
  return schedule.slice(0, 1).map((slot) => ({ ...slot, day }));
}

/** Terms as they are stored. */
function termColumns(terms: Terms) {
  // Remote work happens nowhere in particular
  const place = terms.location_type === "remote" ? null : terms;
  return {
    job_type: terms.job_type,
    location_type: terms.location_type,
    address: place?.address ?? null,
    area: place?.area ?? null,
    latitude: place?.latitude?.toString() ?? null,
    longitude: place?.longitude?.toString() ?? null,
    start_date: terms.start_date,
    end_date: terms.end_date,
    schedule: keptSlots(terms).map((slot) => ({
      day: slot.day,
      startTime: slot.start_time as unknown as typeof time & { precision: 4 },
      endTime: slot.end_time as unknown as typeof time & { precision: 4 },
    })),
    pay_amount: terms.pay_amount.toString(),
    pay_type: terms.pay_type,
    preferred_payment_method: terms.preferred_payment_method,
  };
}

type JobRow = typeof job.$inferSelect;

/** The stored terms in a comparable shape. */
function termsOf(row: JobRow | ReturnType<typeof termColumns>): JobTerms {
  const number = (value: string | null) =>
    value === null ? null : Number(value);
  return {
    ...row,
    pay_amount: Number(row.pay_amount),
    latitude: number(row.latitude),
    longitude: number(row.longitude),
    schedule: (row.schedule ?? []).map((slot) => ({
      day: slot.day,
      start_time: String(slot.startTime),
      end_time: String(slot.endTime),
    })),
  };
}

export async function postJob(input: NewJob, userId: string) {
  const { photos, schedule, pay_amount, ...fields } = input;
  const stored = await resolveJobPhotos(userId, photos);
  const jobId = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(job).values({
      ...fields,
      ...termColumns({ ...fields, schedule, pay_amount }),
      id: jobId,
      userId,
    });
    await replaceJobPhotos(tx, jobId, stored);
  });
  return { jobId };
}

/** The job, locked, if it exists and the user posted it. */
async function lockOwnJob(tx: Transaction, jobId: string, ownerId: string) {
  const found = await lockJob(tx, jobId);
  if (!found || found.userId !== ownerId) throw notFound();
  return found;
}

/** Everything the edit and duplicate forms start from. */
export async function getEditableJob(jobId: string, ownerId: string) {
  const [found] = await db
    .select()
    .from(job)
    .where(and(eq(job.id, jobId), eq(job.userId, ownerId), isNotDeleted()));
  if (!found) throw notFound();

  const [photos, filled] = await Promise.all([
    jobPhotos(jobId),
    countFilledPositions(jobId),
  ]);
  return { job: found, photos, filled, locked: filled > 0 };
}

export async function updateJob(
  { jobId, details, terms }: JobUpdate,
  ownerId: string
) {
  const { photos, ...fields } = details;
  const stored = await resolveJobPhotos(ownerId, photos);

  const result = await db.transaction(async (tx) => {
    const before = await lockOwnJob(tx, jobId, ownerId);
    const filled = await countFilledPositions(jobId, tx);

    if (terms && filled > 0) {
      throw conflict(
        "Someone has been accepted, so pay, dates, schedule and location are locked."
      );
    }
    if (fields.workers_needed < filled) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `${filled} worker${filled === 1 ? " is" : "s are"} already accepted, so the job needs at least that many.`,
      });
    }
    if (
      fields.expires_at !== before.expires_at &&
      fields.expires_at < currentDay()
    ) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Deadline cannot be in the past",
      });
    }

    const columns = terms && termColumns(terms);
    const changes = columns
      ? changedTerms(termsOf(before), termsOf(columns))
      : [];
    const [updated] = await tx
      .update(job)
      .set({ ...fields, ...columns, updatedAt: new Date() })
      .where(eq(job.id, jobId))
      .returning();
    const removedPhotos = await replaceJobPhotos(tx, jobId, stored);

    const wasFull = filled > 0 && filled >= (before.workers_needed ?? 1);
    const isFull = filled > 0 && filled >= fields.workers_needed;
    let restored: string[] = [];
    let rejected: string[] = [];
    if (wasFull && !isFull) {
      restored = await restoreAutoRejected(tx, jobId);
    } else if (!wasFull && isFull) {
      rejected = await rejectPending(tx, jobId, { auto: true });
    }

    const waiting = changes.length
      ? await tx
          .select({ userId: job_application.userId })
          .from(job_application)
          .where(
            and(
              eq(job_application.jobId, jobId),
              eq(job_application.status, "applied")
            )
          )
      : [];

    return { updated, changes, waiting, restored, rejected, removedPhotos };
  });

  const { updated, changes, waiting, restored, rejected } = result;
  const mayEmail =
    waiting.length > 0 &&
    (await withinLimit(`terms-email:${jobId}`, {
      max: CHANGE_EMAILS_PER_DAY,
      windowMs: DAY,
    }));

  await deleteUnusedPhotos(result.removedPhotos);
  await notify([
    ...restored.map((userId) => applicationRestored(updated, userId)),
    ...rejected.map((userId) => applicationRejected(updated, userId, "filled")),
    ...waiting.map(({ userId }) =>
      jobChanged(updated, userId, changes, !mayEmail)
    ),
  ]);

  return { jobId, restored: restored.length, rejected: rejected.length };
}

/** Stops or resumes new applications. Pending ones can still be decided. */
export async function setJobOpen(
  jobId: string,
  ownerId: string,
  open: boolean
) {
  await db.transaction(async (tx) => {
    const found = await lockOwnJob(tx, jobId, ownerId);
    if (open && (!found.expires_at || found.expires_at < currentDay())) {
      throw conflict(
        "The application deadline has passed. Edit the job to set a new one."
      );
    }
    await tx
      .update(job)
      .set({ is_active: open, updatedAt: new Date() })
      .where(eq(job.id, jobId));
  });
}

/**
 * Hides a job from everyone while keeping its records. Not possible once
 * somebody has been accepted, even if that work was later cancelled: such a job
 * has a history and can only be closed.
 */
export async function deleteJob(jobId: string, ownerId: string) {
  const { found, applicants } = await db.transaction(async (tx) => {
    const found = await lockOwnJob(tx, jobId, ownerId);
    const [history] = await tx
      .select({ id: job_application.id })
      .from(job_application)
      .where(
        and(
          eq(job_application.jobId, jobId),
          isNotNull(job_application.accepted_at)
        )
      )
      .limit(1);
    if (history || (await countFilledPositions(jobId, tx)) > 0) {
      throw conflict(
        "Workers have been accepted, so this job can only be closed."
      );
    }
    const applicants = await rejectPending(tx, jobId, { auto: false });
    await tx
      .update(job)
      .set({ deleted_at: new Date(), is_active: false })
      .where(eq(job.id, jobId));
    return { found, applicants };
  });

  await notify(applicants.map((userId) => jobRemoved(found, userId)));
}

/** The same, for pages: null instead of an error. */
export async function findEditableJob(jobId: string, ownerId: string) {
  try {
    return await getEditableJob(jobId, ownerId);
  } catch (error) {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") return null;
    throw error;
  }
}
