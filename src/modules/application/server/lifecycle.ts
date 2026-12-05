/** What either side can do with an application after it is sent. */
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import db from "@/db";
import type { Party } from "@/db/enums";
import { job, job_application, user } from "@/db/schema";
import { countFilledPositions } from "@/modules/job/server/access";
import {
  lockJob,
  restoreAutoRejected,
  Transaction,
} from "@/modules/job/server/applications";
import { applicationRestored } from "@/modules/job/server/events";
import { notify } from "@/modules/notification/server/notify";
import type {
  CompletionInput,
  ReviewInput,
} from "../config/application.config";
import {
  completionAmount,
  completionStandsAt,
  hasStarted,
  otherParty,
  reviewsCloseAt,
} from "../utils/engagement";
import {
  applicationCancelled,
  applicationWithdrawn,
  completionConfirmed,
  completionDisputed,
  completionRequested,
  Recipient,
  reviewReceived,
  reviewVisible,
} from "./events";
import { settleCompletions } from "./settle";

const notFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "Application not found." });
const conflict = (message: string) =>
  new TRPCError({ code: "CONFLICT", message });

interface Context {
  tx: Transaction;
  job: typeof job.$inferSelect;
  application: typeof job_application.$inferSelect;
  role: Party;
  /** The other side */
  other: Recipient;
  /** Saves changes to this application */
  save: (values: Partial<typeof job_application.$inferInsert>) => Promise<void>;
}

/**
 * Runs a change as one of the two people concerned, with the job locked so that
 * positions are counted correctly. Anyone else is told it does not exist.
 */
async function asParty<T>(
  applicationId: string,
  userId: string,
  run: (context: Context) => Promise<T>
) {
  // A request that has run out is settled before anything else is decided
  await settleCompletions({ applicationId });

  return db.transaction(async (tx) => {
    const [found] = await tx
      .select({
        jobId: job_application.jobId,
        workerId: job_application.userId,
        ownerId: job.userId,
      })
      .from(job_application)
      .innerJoin(job, eq(job.id, job_application.jobId))
      .where(eq(job_application.id, applicationId));
    if (!found || ![found.workerId, found.ownerId].includes(userId)) {
      throw notFound();
    }
    const role: Party = found.workerId === userId ? "worker" : "employer";

    const target = await lockJob(tx, found.jobId);
    if (!target) throw notFound();
    const [application] = await tx
      .select()
      .from(job_application)
      .where(eq(job_application.id, applicationId));

    return run({
      tx,
      job: target,
      application,
      role,
      other: {
        userId: role === "worker" ? found.ownerId : found.workerId,
        role: otherParty(role),
      },
      save: async (values) => {
        await tx
          .update(job_application)
          .set({ ...values, updated_at: new Date() })
          .where(eq(job_application.id, applicationId));
      },
    });
  });
}

async function actorOf(userId: string) {
  const [found] = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(eq(user.id, userId));
  return found;
}

function requireAccepted({ application }: Context) {
  if (application.status !== "accepted") {
    throw conflict("This is only possible while the work is accepted.");
  }
}

/** Takes back an application nobody has decided yet. It can be sent again. */
export async function withdraw(applicationId: string, userId: string) {
  const target = await asParty(applicationId, userId, async (context) => {
    if (context.role !== "worker") throw notFound();
    if (context.application.status !== "applied") {
      throw conflict("Only a pending application can be withdrawn.");
    }
    await context.save({ status: "withdrawn", withdrawn_at: new Date() });
    return context.job;
  });
  await notify([applicationWithdrawn(target, await actorOf(userId))]);
}

/**
 * Ends accepted work without completing it. The position opens again, and those
 * turned away only because the job was full are pending once more.
 */
export async function cancel(
  applicationId: string,
  userId: string,
  reason: string
) {
  const result = await asParty(applicationId, userId, async (context) => {
    requireAccepted(context);
    const { tx, job: target, application, role } = context;
    if (application.completion_requested_at) {
      throw conflict("Answer the completion request first.");
    }
    const wasFull =
      (await countFilledPositions(target.id, tx)) >=
      (target.workers_needed ?? 1);
    await context.save({
      status: "cancelled",
      cancelled_at: new Date(),
      cancelled_by: role,
      cancel_reason: reason,
      dispute_reason: null,
    });
    const restored = wasFull ? await restoreAutoRejected(tx, target.id) : [];
    return { target, other: context.other, restored };
  });

  const { target, other, restored } = result;
  await notify([
    applicationCancelled(target, other, await actorOf(userId), reason),
    ...restored.map((id) => applicationRestored(target, id)),
  ]);
}

/** One side says the work is done; the other is asked to confirm. */
export async function requestCompletion(
  applicationId: string,
  userId: string,
  input: CompletionInput
) {
  const result = await asParty(applicationId, userId, async (context) => {
    requireAccepted(context);
    const { job: target, application, role } = context;
    if (application.completion_requested_at) {
      throw conflict("The work has already been marked as done.");
    }
    if (!hasStarted(target.start_date)) {
      throw conflict("The work has not started yet.");
    }
    const worth = completionAmount(
      target.pay_type,
      Number(target.pay_amount ?? 0),
      input
    );
    if ("problem" in worth) {
      throw new TRPCError({ code: "BAD_REQUEST", message: worth.problem });
    }

    const now = new Date();
    await context.save({
      completion_requested_by: role,
      completion_requested_at: now,
      completion_hours: worth.hours?.toString() ?? null,
      completion_amount: worth.amount.toString(),
      dispute_reason: null,
    });
    return {
      target,
      other: context.other,
      amount: worth.amount,
      standsAt: completionStandsAt(now, target.end_date),
    };
  });

  const { target, other, amount, standsAt } = result;
  await notify([
    completionRequested(target, other, await actorOf(userId), amount, standsAt),
  ]);
}

function requireTheirRequest(context: Context) {
  requireAccepted(context);
  const asker = context.application.completion_requested_by;
  if (!asker) throw conflict("There is no completion request to answer.");
  if (asker === context.role) {
    throw conflict("The other side has to answer your request.");
  }
}

export async function confirmCompletion(applicationId: string, userId: string) {
  const result = await asParty(applicationId, userId, async (context) => {
    requireTheirRequest(context);
    await context.save({ status: "completed", completed_at: new Date() });
    return { target: context.job, other: context.other };
  });
  await notify([completionConfirmed(result.target, result.other)]);
}

/** Turns a completion request down, which clears it and its timer. */
export async function disputeCompletion(
  applicationId: string,
  userId: string,
  reason: string
) {
  const result = await asParty(applicationId, userId, async (context) => {
    requireTheirRequest(context);
    await context.save({
      completion_requested_by: null,
      completion_requested_at: null,
      completion_hours: null,
      completion_amount: null,
      dispute_reason: reason,
    });
    return { target: context.job, other: context.other };
  });
  const { target, other } = result;
  await notify([
    completionDisputed(target, other, await actorOf(userId), reason),
  ]);
}

/** One review per side, written within the window and never changed. */
export async function writeReview(
  applicationId: string,
  userId: string,
  { rating, text }: ReviewInput
) {
  const result = await asParty(applicationId, userId, async (context) => {
    const { application, role } = context;
    if (application.status !== "completed" || !application.completed_at) {
      throw conflict("Only completed work can be reviewed.");
    }
    const now = new Date();
    if (now >= reviewsCloseAt(application.completed_at)) {
      throw conflict("The time for reviewing this work has passed.");
    }
    const isEmployer = role === "employer";
    const mine = isEmployer
      ? application.employer_rating
      : application.worker_rating;
    if (mine !== null) throw conflict("You have already reviewed this work.");
    const theirs = isEmployer
      ? application.worker_rating
      : application.employer_rating;

    await context.save({
      ...(isEmployer
        ? {
            employer_rating: rating,
            employer_review: text,
            employer_reviewed_at: now,
          }
        : {
            worker_rating: rating,
            worker_review: text,
            worker_reviewed_at: now,
          }),
      // With both in, both are readable now
      ...(theirs !== null && { reviews_announced_at: now }),
    });
    return {
      target: context.job,
      other: context.other,
      revealed: theirs !== null,
    };
  });

  const { target, other, revealed } = result;
  await notify([
    revealed ? reviewVisible(target, other) : reviewReceived(target, other),
  ]);
  return { revealed };
}

/** The worker's own record of whether the money arrived. */
export async function setPaymentReceived(
  applicationId: string,
  userId: string,
  received: boolean
) {
  await asParty(applicationId, userId, async (context) => {
    if (context.role !== "worker") throw notFound();
    if (context.application.status !== "completed") {
      throw conflict("Payment is recorded once the work is completed.");
    }
    await context.save({ payment_received_at: received ? new Date() : null });
  });
}
