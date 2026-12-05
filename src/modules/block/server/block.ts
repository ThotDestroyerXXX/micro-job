/** Blocking and unblocking a member. */
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, isNull, or } from "drizzle-orm";
import db from "@/db";
import { block, job, job_application, user } from "@/db/schema";
import * as work from "@/modules/application/server/events";
import { isNotDeleted } from "@/modules/job/server/access";
import { applicationRejected } from "@/modules/job/server/events";
import {
  NotificationEvent,
  notify,
} from "@/modules/notification/server/notify";

/**
 * Keeps another member away, and closes whatever is still undecided between the
 * two: their applications are turned down, one's own are taken back. The other
 * side gets the usual notice, which says nothing about a block. Accepted work
 * carries on.
 */
export async function blockMember(blockerId: string, blockedId: string) {
  if (blockerId === blockedId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "You cannot block yourself.",
    });
  }

  const events = await db.transaction(async (tx) => {
    const people = await tx
      .select({ id: user.id, name: user.name, deletedAt: user.deletedAt })
      .from(user)
      .where(or(eq(user.id, blockerId), eq(user.id, blockedId)));
    const blocker = people.find((person) => person.id === blockerId);
    const blocked = people.find((person) => person.id === blockedId);
    if (!blocker || !blocked || blocked.deletedAt) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Member not found." });
    }

    // Both people's jobs, always in the same order, so that nobody can apply or
    // be accepted while this is under way
    await tx
      .select({ id: job.id })
      .from(job)
      .where(or(eq(job.userId, blockerId), eq(job.userId, blockedId)))
      .orderBy(asc(job.id))
      .for("update");
    await tx
      .insert(block)
      .values({ blockerId, blockedId })
      .onConflictDoNothing();

    const pending = await tx
      .select({
        id: job_application.id,
        workerId: job_application.userId,
        job: { id: job.id, title: job.title, userId: job.userId },
      })
      .from(job_application)
      .innerJoin(job, eq(job.id, job_application.jobId))
      .where(
        and(
          eq(job_application.status, "applied"),
          isNotDeleted(),
          or(
            and(
              eq(job.userId, blockerId),
              eq(job_application.userId, blockedId)
            ),
            and(
              eq(job.userId, blockedId),
              eq(job_application.userId, blockerId)
            )
          )
        )
      );

    const now = new Date();
    const events: NotificationEvent[] = [];
    for (const item of pending) {
      const takenBack = item.workerId === blockerId;
      await tx
        .update(job_application)
        .set(
          takenBack
            ? { status: "withdrawn", withdrawn_at: now, updated_at: now }
            : {
                status: "rejected",
                rejected_at: now,
                auto_rejected: false,
                updated_at: now,
              }
        )
        .where(eq(job_application.id, item.id));
      events.push(
        takenBack
          ? work.applicationWithdrawn(item.job, {
              id: blockerId,
              name: blocker.name,
            })
          : applicationRejected(item.job, item.workerId, "declined")
      );
    }
    return events;
  });
  await notify(events);
}

export async function unblockMember(blockerId: string, blockedId: string) {
  await db
    .delete(block)
    .where(and(eq(block.blockerId, blockerId), eq(block.blockedId, blockedId)));
}

/** The people this person blocked, the latest first. */
export function listBlocked(blockerId: string) {
  return db
    .select({ id: user.id, name: user.name })
    .from(block)
    .innerJoin(user, eq(user.id, block.blockedId))
    .where(and(eq(block.blockerId, blockerId), isNull(user.deletedAt)))
    .orderBy(desc(block.createdAt));
}
