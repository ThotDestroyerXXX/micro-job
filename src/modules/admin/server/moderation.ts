/** What a moderator can do. Every change is written to the log. */
import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNotNull, isNull, or } from "drizzle-orm";
import db from "@/db";
import type { AdminAction, AppealOutcome, Party } from "@/db/enums";
import {
  admin_action,
  appeal,
  job,
  job_application,
  report,
  session,
  user,
} from "@/db/schema";
import { closeAppeals, createAppeal } from "@/modules/appeal/server/appeal";
import * as work from "@/modules/application/server/events";
import { settleCompletions } from "@/modules/application/server/settle";
import {
  countFilledPositions,
  isNotDeleted,
} from "@/modules/job/server/access";
import {
  lockJob,
  restoreAutoRejected,
  Transaction,
} from "@/modules/job/server/applications";
import * as posts from "@/modules/job/server/events";
import {
  emailAccount,
  NotificationEvent,
  notify,
} from "@/modules/notification/server/notify";
import { reportClosed } from "@/modules/report/server/events";

const SUSPENDED = "The other account was suspended.";

const notFound = (what: string) =>
  new TRPCError({ code: "NOT_FOUND", message: `${what} not found.` });
const conflict = (message: string) =>
  new TRPCError({ code: "CONFLICT", message });

async function log(
  executor: Pick<typeof db, "insert">,
  adminId: string,
  action: AdminAction,
  targetId: string,
  summary: string,
  note: string
) {
  await executor.insert(admin_action).values({
    id: randomUUID(),
    adminId,
    action,
    targetId,
    summary,
    note,
  });
}

export async function closeReport(
  adminId: string,
  reportId: string,
  status: "resolved" | "dismissed",
  note: string
) {
  const [closed] = await db
    .update(report)
    .set({
      status,
      resolution: note,
      resolvedBy: adminId,
      resolvedAt: new Date(),
    })
    .where(and(eq(report.id, reportId), eq(report.status, "open")))
    .returning({
      reason: report.reason,
      targetType: report.targetType,
      reporterId: report.reporterId,
    });
  if (!closed) throw conflict("This report has already been closed.");
  await log(
    db,
    adminId,
    status === "resolved" ? "resolve_report" : "dismiss_report",
    reportId,
    `${closed.targetType} reported: ${closed.reason}`,
    note
  );
  await notify([reportClosed(closed.reporterId, closed.targetType, status)]);
}

async function findJob(jobId: string) {
  const [found] = await db
    .select()
    .from(job)
    .where(and(eq(job.id, jobId), isNotDeleted()));
  if (!found) throw notFound("Job");
  return found;
}

/** Keeps a job from the public until it is restored. Nothing is lost. */
export async function hideJob(adminId: string, jobId: string, reason: string) {
  const found = await findJob(jobId);
  if (found.hidden_at) throw conflict("This job is already hidden.");
  await db
    .update(job)
    .set({ hidden_at: new Date(), hidden_reason: reason })
    .where(eq(job.id, jobId));
  await log(db, adminId, "hide_job", jobId, found.title ?? "Job", reason);
  await notify([posts.jobHidden(found, reason)]);
}

export async function restoreJob(adminId: string, jobId: string, note: string) {
  const found = await findJob(jobId);
  if (!found.hidden_at) throw conflict("This job is not hidden.");
  await db
    .update(job)
    .set({ hidden_at: null, hidden_reason: null })
    .where(eq(job.id, jobId));
  await log(db, adminId, "restore_job", jobId, found.title ?? "Job", note);
  await notify([posts.jobRestored(found)]);
}

/**
 * Closes everything a suspended account is in the middle of: pending
 * applications on both sides, and accepted work, which counts on nobody's record.
 * Finished work and history stay as they are.
 */
async function endOpenWork(tx: Transaction, userId: string) {
  const involved = and(
    inArray(job_application.status, ["applied", "accepted"]),
    or(eq(job_application.userId, userId), eq(job.userId, userId)),
    isNotDeleted()
  );
  const find = () =>
    tx
      .select({
        id: job_application.id,
        jobId: job.id,
        workerId: job_application.userId,
        status: job_application.status,
      })
      .from(job_application)
      .innerJoin(job, eq(job.id, job_application.jobId))
      .where(involved);

  // Lock the jobs first, always in the same order, then look again
  const jobs = new Map<string, typeof job.$inferSelect>();
  for (const jobId of [...new Set((await find()).map((r) => r.jobId))].sort()) {
    jobs.set(jobId, await lockJob(tx, jobId));
  }

  const now = new Date();
  const events: NotificationEvent[] = [];
  const reopened = new Set<string>();
  for (const row of await find()) {
    const target = jobs.get(row.jobId);
    if (!target) continue;
    const ownJob = target.userId === userId;
    if (row.status === "applied") {
      await tx
        .update(job_application)
        .set({ status: "rejected", rejected_at: now, updated_at: now })
        .where(eq(job_application.id, row.id));
      events.push(
        ownJob
          ? posts.applicationRejected(target, row.workerId, "unavailable")
          : posts.applicationClosed(target)
      );
      continue;
    }

    const filled = await countFilledPositions(row.jobId, tx);
    if (!ownJob && filled >= (target.workers_needed ?? 1)) {
      reopened.add(row.jobId);
    }
    await tx
      .update(job_application)
      .set({
        status: "cancelled",
        cancelled_at: now,
        cancelled_by: "platform",
        cancel_reason: SUSPENDED,
        completion_requested_by: null,
        completion_requested_at: null,
        completion_hours: null,
        completion_amount: null,
        updated_at: now,
      })
      .where(eq(job_application.id, row.id));
    events.push(
      work.applicationCancelled(
        target,
        ownJob
          ? { userId: row.workerId, role: "worker" }
          : { userId: target.userId, role: "employer" },
        "A moderator",
        SUSPENDED
      )
    );
  }

  // Nothing of theirs may come back when a position opens
  await tx
    .update(job_application)
    .set({ auto_rejected: false })
    .where(eq(job_application.userId, userId));
  for (const jobId of reopened) {
    const target = jobs.get(jobId)!;
    for (const applicant of await restoreAutoRejected(tx, jobId)) {
      events.push(posts.applicationRestored(target, applicant));
    }
  }
  return events;
}

export async function banUser(adminId: string, userId: string, reason: string) {
  if (adminId === userId) throw conflict("You cannot suspend yourself.");
  // Work that has already run its course completes rather than being cancelled
  await settleCompletions({ userId });

  const { events, token } = await db.transaction(async (tx) => {
    const [target] = await tx
      .select({
        name: user.name,
        role: user.role,
        banned: user.banned,
        deletedAt: user.deletedAt,
      })
      .from(user)
      .where(eq(user.id, userId))
      .for("update");
    if (!target || target.deletedAt) throw notFound("User");
    if (target.role === "admin") {
      throw conflict("Administrators cannot be suspended.");
    }
    if (target.banned) throw conflict("This account is already suspended.");

    await tx
      .update(user)
      .set({
        banned: true,
        banReason: reason,
        banExpires: null,
        updatedAt: new Date(),
      })
      .where(eq(user.id, userId));
    // Signed out everywhere, at once
    await tx.delete(session).where(eq(session.userId, userId));
    const events = await endOpenWork(tx, userId);
    await log(tx, adminId, "ban_user", userId, target.name, reason);
    return { events, token: await createAppeal(tx, userId, reason) };
  });
  await notify(events);
  emailAccount(userId, {
    subject: "Your MicroJob account is suspended",
    body: `A moderator suspended your account. Reason: ${reason} If you think this is a mistake, you can appeal once.`,
    link: `/appeal/${token}`,
    action: "Appeal This Decision",
  });
}

/** Their jobs reappear by themselves: listings leave out suspended owners. */
export async function unbanUser(adminId: string, userId: string, note: string) {
  const [restored] = await db
    .update(user)
    .set({ banned: false, banReason: null, banExpires: null })
    .where(and(eq(user.id, userId), eq(user.banned, true)))
    .returning({ name: user.name });
  if (!restored) throw conflict("This account is not suspended.");
  await closeAppeals(db, userId, adminId);
  await log(db, adminId, "unban_user", userId, restored.name, note);
  await notify([
    {
      userId,
      type: "account_restored",
      title: "Your account is restored",
      body: "The suspension has been lifted.",
      link: "/dashboard",
    },
  ]);
}

/** Answers an appeal: the suspension is lifted, or it stays. */
export async function decideAppeal(
  adminId: string,
  appealId: string,
  decision: AppealOutcome,
  note: string
) {
  const [found] = await db
    .select({
      userId: appeal.userId,
      decidedAt: appeal.decidedAt,
      name: user.name,
    })
    .from(appeal)
    .innerJoin(user, eq(user.id, appeal.userId))
    .where(and(eq(appeal.id, appealId), isNotNull(appeal.submittedAt)));
  if (!found) throw notFound("Appeal");
  const decided = () => conflict("This appeal has already been decided.");
  if (found.decidedAt) throw decided();
  // Lifting closes the appeal, and tells the person
  if (decision === "lifted") return unbanUser(adminId, found.userId, note);

  const [upheld] = await db
    .update(appeal)
    .set({ outcome: "upheld", decidedAt: new Date(), decidedBy: adminId })
    .where(and(eq(appeal.id, appealId), isNull(appeal.decidedAt)))
    .returning({ id: appeal.id });
  if (!upheld) throw decided();
  await log(db, adminId, "uphold_ban", found.userId, found.name, note);
  emailAccount(found.userId, {
    subject: "Your appeal was reviewed",
    body: "A moderator read your appeal. The suspension stays.",
  });
}

/** Takes a review out of sight and out of the rating, for good. */
export async function removeReview(
  adminId: string,
  applicationId: string,
  author: Party,
  note: string
) {
  const byEmployer = author === "employer";
  const column = byEmployer
    ? job_application.employer_rating
    : job_application.worker_rating;
  const removedAt = byEmployer
    ? job_application.employer_review_removed_at
    : job_application.worker_review_removed_at;

  const [found] = await db
    .select({
      rating: column,
      removedAt,
      workerId: job_application.userId,
      job: { id: job.id, title: job.title, userId: job.userId },
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(eq(job_application.id, applicationId));
  if (!found || found.rating === null) throw notFound("Review");
  if (found.removedAt) throw conflict("This review has already been removed.");

  await db
    .update(job_application)
    .set(
      byEmployer
        ? { employer_review_removed_at: new Date() }
        : { worker_review_removed_at: new Date() }
    )
    .where(and(eq(job_application.id, applicationId), isNull(removedAt)));
  await log(
    db,
    adminId,
    "remove_review",
    applicationId,
    `Review by the ${author} on ${found.job.title ?? "a job"}`,
    note
  );
  await notify([
    work.reviewRemoved(found.job, {
      userId: byEmployer ? found.job.userId : found.workerId,
      role: author,
    }),
  ]);
}
