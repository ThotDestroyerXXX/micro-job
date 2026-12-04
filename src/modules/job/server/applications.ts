import { TRPCError } from "@trpc/server";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import db from "@/db";
import { job, job_application } from "@/db/schema";
import { CLOSED_MESSAGES, getClosedReason } from "../utils/application-rules";
import { countFilledPositions } from "./access";

// Both operations lock the job row first, so that two requests for the same job
// run one after the other and cannot both take the last position.

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function lockJob(tx: Transaction, jobId: string) {
  const [locked] = await tx
    .select()
    .from(job)
    .where(eq(job.id, jobId))
    .for("update");
  return locked;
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
  await db.transaction(async (tx) => {
    const target = await lockJob(tx, jobId);
    if (!target) throw notFound("Job not found.");
    if (target.userId === userId) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You cannot apply to your own job.",
      });
    }

    const [existing] = await tx
      .select({ id: job_application.id })
      .from(job_application)
      .where(
        and(
          eq(job_application.jobId, jobId),
          eq(job_application.userId, userId)
        )
      );
    if (existing) throw conflict("You have already applied to this job.");
    // Hidden jobs are not revealed to people who have not applied
    if (target.is_visible === false) throw notFound("Job not found.");

    const closed = getClosedReason(
      target,
      await countFilledPositions(jobId, tx)
    );
    if (closed) throw conflict(CLOSED_MESSAGES[closed]);

    await tx.insert(job_application).values({
      id: randomUUID(),
      userId,
      jobId,
      application_reason: coverLetter,
      status: "applied",
    });
  });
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
  return db.transaction(async (tx) => {
    const [owned] = await tx
      .select({ jobId: job_application.jobId })
      .from(job_application)
      .innerJoin(job, eq(job.id, job_application.jobId))
      .where(
        and(eq(job_application.id, applicationId), eq(job.userId, ownerId))
      );
    if (!owned) throw notFound("Application not found.");

    const target = await lockJob(tx, owned.jobId);
    // Read the status only after the lock, so it cannot be stale
    const [application] = await tx
      .select({ status: job_application.status })
      .from(job_application)
      .where(eq(job_application.id, applicationId));
    if (application.status !== "applied") {
      throw conflict("This application has already been decided.");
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
        updated_at: now,
      })
      .where(eq(job_application.id, applicationId));

    if (decision !== "accepted" || filled + 1 < needed) {
      return { autoRejected: 0 };
    }

    const rejected = await tx
      .update(job_application)
      .set({ status: "rejected", updated_at: now })
      .where(
        and(
          eq(job_application.jobId, owned.jobId),
          eq(job_application.status, "applied")
        )
      )
      .returning({ id: job_application.id });
    return { autoRejected: rejected.length };
  });
}
