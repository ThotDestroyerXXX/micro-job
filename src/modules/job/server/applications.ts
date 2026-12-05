import { TRPCError } from "@trpc/server";
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import db from "@/db";
import { job, job_application, user } from "@/db/schema";
import { blockedBetween, notBlocked } from "@/modules/block/server/blocks";
import { notify } from "@/modules/notification/server/notify";
import { CLOSED_MESSAGES, getClosedReason } from "../utils/application-rules";
import { countFilledPositions, isNotDeleted } from "./access";
import {
  applicationAccepted,
  applicationReceived,
  applicationRejected,
} from "./events";

// Every operation locks the job row first, so that two requests for the same job
// run one after the other and cannot both take the last position.

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The job, unless it is missing or deleted. */
export async function lockJob(tx: Transaction, jobId: string) {
  const [locked] = await tx
    .select()
    .from(job)
    .where(and(eq(job.id, jobId), isNotDeleted()))
    .for("update");
  return locked;
}

/** Rejects every pending application and returns whose they were. */
export async function rejectPending(
  tx: Transaction,
  jobId: string,
  { auto }: { auto: boolean }
) {
  const rejected = await tx
    .update(job_application)
    .set({
      status: "rejected",
      auto_rejected: auto,
      rejected_at: new Date(),
      updated_at: new Date(),
    })
    .where(
      and(
        eq(job_application.jobId, jobId),
        eq(job_application.status, "applied")
      )
    )
    .returning({ userId: job_application.userId });
  return rejected.map((row) => row.userId);
}

/** Those turned away only because the job was full are pending again. */
export async function restoreAutoRejected(tx: Transaction, jobId: string) {
  const restored = await tx
    .update(job_application)
    .set({
      status: "applied",
      auto_rejected: false,
      rejected_at: null,
      updated_at: new Date(),
    })
    .where(
      and(
        eq(job_application.jobId, jobId),
        eq(job_application.status, "rejected"),
        eq(job_application.auto_rejected, true),
        notBlocked(
          sql`"job_application"."user_id"`,
          sql`(select user_id from job where id = ${jobId})`
        )
      )
    )
    .returning({ userId: job_application.userId });
  return restored.map((row) => row.userId);
}

const notFound = (message: string) =>
  new TRPCError({ code: "NOT_FOUND", message });
const conflict = (message: string) =>
  new TRPCError({ code: "CONFLICT", message });

export async function submitApplication({
  jobId,
  userId,
  coverLetter,
}: {
  jobId: string;
  userId: string;
  coverLetter: string;
}) {
  const target = await db.transaction(async (tx) => {
    const target = await lockJob(tx, jobId);
    if (!target) throw notFound("Job not found.");
    if (target.userId === userId) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You cannot apply to your own job.",
      });
    }

    const [existing] = await tx
      .select({ id: job_application.id, status: job_application.status })
      .from(job_application)
      .where(
        and(
          eq(job_application.jobId, jobId),
          eq(job_application.userId, userId)
        )
      );
    if (existing?.status === "cancelled") {
      throw conflict("You cannot apply again after a cancellation.");
    }
    if (existing && existing.status !== "withdrawn") {
      throw conflict("You have already applied to this job.");
    }
    const [owner] = await tx
      .select({ banned: user.banned })
      .from(user)
      .where(eq(user.id, target.userId));
    // Private and removed jobs are not revealed to people who have not applied
    if (target.is_visible === false || target.hidden_at || owner.banned) {
      throw notFound("Job not found.");
    }

    if (await blockedBetween(userId, target.userId, tx)) {
      throw conflict("You cannot apply to this job.");
    }

    const closed = getClosedReason(
      target,
      await countFilledPositions(jobId, tx)
    );
    if (closed) throw conflict(CLOSED_MESSAGES[closed]);

    const fresh = {
      application_reason: coverLetter,
      status: "applied" as const,
      applied_at: new Date(),
      rejected_at: null,
    };
    if (existing) {
      // A withdrawn application is sent again
      await tx
        .update(job_application)
        .set({ ...fresh, withdrawn_at: null, updated_at: new Date() })
        .where(eq(job_application.id, existing.id));
    } else {
      await tx
        .insert(job_application)
        .values({ ...fresh, id: randomUUID(), userId, jobId });
    }
    return target;
  });

  const [applicant] = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(eq(user.id, userId));
  await notify([applicationReceived(target, applicant)]);
}

/**
 * Accepts or rejects a pending application. The decision is final. Filling the
 * last position rejects every application that is still pending.
 */
export async function decideApplication({
  applicationId,
  ownerId,
  decision,
}: {
  applicationId: string;
  ownerId: string;
  decision: "accepted" | "rejected";
}) {
  const result = await db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ jobId: job_application.jobId })
      .from(job_application)
      .innerJoin(job, eq(job.id, job_application.jobId))
      .where(
        and(eq(job_application.id, applicationId), eq(job.userId, ownerId))
      );
    if (!owned) throw notFound("Application not found.");

    const target = await lockJob(tx, owned.jobId);
    if (!target) throw notFound("Application not found.");
    // Read the status only after the lock, so it cannot be stale
    const [application] = await tx
      .select({
        status: job_application.status,
        userId: job_application.userId,
      })
      .from(job_application)
      .where(eq(job_application.id, applicationId));
    if (application.status !== "applied") {
      throw conflict("This application has already been decided.");
    }

    if (decision === "accepted" && target.hidden_at) {
      throw conflict(
        "A moderator has hidden this job, so nobody can be accepted until it is restored."
      );
    }

    if (
      decision === "accepted" &&
      (await blockedBetween(application.userId, ownerId, tx))
    ) {
      throw conflict("This application can no longer be accepted.");
    }

    const now = new Date();
    const needed = target.workers_needed ?? 1;
    const filled = await countFilledPositions(owned.jobId, tx);
    if (decision === "accepted" && filled >= needed) {
      throw conflict(CLOSED_MESSAGES.filled);
    }

    await tx
      .update(job_application)
      .set({
        status: decision,
        accepted_at: decision === "accepted" ? now : null,
        rejected_at: decision === "rejected" ? now : null,
        updated_at: now,
      })
      .where(eq(job_application.id, applicationId));

    const isNowFull = decision === "accepted" && filled + 1 >= needed;
    const others = isNowFull
      ? await rejectPending(tx, owned.jobId, { auto: true })
      : [];
    return { target, applicant: application.userId, others };
  });

  const { target, applicant, others } = result;
  await notify([
    decision === "accepted"
      ? applicationAccepted(target, applicant)
      : applicationRejected(target, applicant, "declined"),
    ...others.map((userId) => applicationRejected(target, userId, "filled")),
  ]);
  return { autoRejected: others.length };
}
