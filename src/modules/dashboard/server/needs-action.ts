/** Gathers what waits for a member, as either side of any work. */
import { and, count, eq, gt, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import db from "@/db";
import { job, job_application, user } from "@/db/schema";
import { settleCompletions } from "@/modules/application/server/settle";
import { REVIEW_DAYS } from "@/modules/application/utils/engagement";
import { listConversations } from "@/modules/chat/server/chat";
import { isNotDeleted } from "@/modules/job/server/access";
import { Action, sortActions, workActions } from "../utils/actions";

const DAY = 24 * 60 * 60 * 1000;
const UNTITLED = "Untitled job";

/** Accepted work, work that can still be reviewed, and unpaid work. */
async function workWaiting(userId: string, now: Date): Promise<Action[]> {
  const worker = alias(user, "worker");
  const owner = alias(user, "owner");
  const reviewable = new Date(now.getTime() - REVIEW_DAYS * DAY);

  const rows = await db
    .select({
      record: job_application,
      title: job.title,
      startDate: job.start_date,
      endDate: job.end_date,
      payType: job.pay_type,
      payAmount: job.pay_amount,
      deletedAt: job.deleted_at,
      workerId: job_application.userId,
      workerName: worker.name,
      ownerName: owner.name,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .innerJoin(worker, eq(worker.id, job_application.userId))
    .innerJoin(owner, eq(owner.id, job.userId))
    .where(
      and(
        or(eq(job_application.userId, userId), eq(job.userId, userId)),
        or(
          eq(job_application.status, "accepted"),
          and(
            eq(job_application.status, "completed"),
            or(
              gt(job_application.completed_at, reviewable),
              and(
                eq(job_application.userId, userId),
                isNull(job_application.payment_received_at)
              )
            )
          )
        )
      )
    );

  return rows.flatMap((row) => {
    const viewer = row.workerId === userId ? "worker" : "employer";
    return workActions(
      {
        // The whole record stays here: only what workActions picks leaves
        record: row.record,
        title: row.title ?? UNTITLED,
        startDate: row.startDate,
        endDate: row.endDate,
        payType: row.payType,
        payAmount: Number(row.payAmount ?? 0),
        deleted: !!row.deletedAt,
        viewer,
        other: viewer === "worker" ? row.ownerName : row.workerName,
      },
      now
    );
  });
}

/** Jobs of this member with applications waiting for an answer. */
async function applicantsWaiting(userId: string): Promise<Action[]> {
  const rows = await db
    .select({
      jobId: job.id,
      title: job.title,
      deadline: job.expires_at,
      count: count(job_application.id),
    })
    .from(job)
    .innerJoin(job_application, eq(job_application.jobId, job.id))
    .where(
      and(
        eq(job.userId, userId),
        isNotDeleted(),
        // Nobody can be accepted while a moderator hides the job
        isNull(job.hidden_at),
        eq(job_application.status, "applied")
      )
    )
    .groupBy(job.id);

  return rows.map((row) => ({
    ...row,
    kind: "applicants",
    title: row.title ?? UNTITLED,
  }));
}

async function messagesWaiting(userId: string): Promise<Action[]> {
  const conversations = await listConversations(userId);
  return conversations
    .filter((item) => item.unread > 0)
    .map((item) => ({
      kind: "message",
      applicationId: item.applicationId,
      title: item.jobTitle ?? UNTITLED,
      other: item.other.name,
      count: item.unread,
      preview: item.preview,
      sentAt: item.sentAt,
    }));
}

export async function listNeededActions(userId: string, now = new Date()) {
  await settleCompletions({ userId });
  const groups = await Promise.all([
    workWaiting(userId, now),
    applicantsWaiting(userId),
    messagesWaiting(userId),
  ]);
  return sortActions(groups.flat());
}
