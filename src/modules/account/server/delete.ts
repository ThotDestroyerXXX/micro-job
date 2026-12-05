/**
 * Closing an account. Everything personal goes. What other people share with it
 * (work, pay, reviews, messages) stays, under "Deleted member".
 */
import { TRPCError } from "@trpc/server";
import { and, asc, eq, inArray, isNull, like, or, sql } from "drizzle-orm";
import db from "@/db";
import { escapeLike } from "@/db/like";
import {
  account,
  admin_action,
  appeal,
  block,
  job,
  job_application,
  job_favorite,
  job_image,
  message,
  notification,
  notification_preference,
  session,
  user,
  user_availability,
  verification,
} from "@/db/schema";
import * as work from "@/modules/application/server/events";
import { settleCompletions } from "@/modules/application/server/settle";
import { isNotDeleted } from "@/modules/job/server/access";
import { rejectPending, Transaction } from "@/modules/job/server/applications";
import { applicationRejected } from "@/modules/job/server/events";
import {
  NotificationEvent,
  notify,
} from "@/modules/notification/server/notify";
import { publicIdOf } from "@/modules/photo/server/cloudinary";
import { deleteUnusedPhotos } from "@/modules/photo/server/photos";
import { requirePassword } from "./password";

export const DELETED_NAME = "Deleted member";

const conflict = (message: string) =>
  new TRPCError({ code: "CONFLICT", message });

/** Accepted work that is not finished, on either side. */
export function openWork(
  userId: string,
  executor: Pick<typeof db, "select"> = db
) {
  return executor
    .select({
      applicationId: job_application.id,
      jobId: job.id,
      title: job.title,
      asEmployer: sql<boolean>`${job.userId} = ${userId}`,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(
        eq(job_application.status, "accepted"),
        or(eq(job_application.userId, userId), eq(job.userId, userId)),
        isNotDeleted()
      )
    );
}

/** What must be finished or cancelled before the account can go. */
export async function deletionBlockers(userId: string) {
  await settleCompletions({ userId });
  return openWork(userId);
}

/**
 * Locks every job this touches, always in the same order, so that nobody can be
 * accepted while the account is being closed.
 */
async function lockInvolvedJobs(tx: Transaction, userId: string) {
  await tx
    .select({ id: job.id })
    .from(job)
    .where(
      or(
        eq(job.userId, userId),
        inArray(
          job.id,
          tx
            .select({ id: job_application.jobId })
            .from(job_application)
            .where(eq(job_application.userId, userId))
        )
      )
    )
    .orderBy(asc(job.id))
    .for("update");
}

/** Pending applications close on both sides, and nothing comes back later. */
async function closePending(tx: Transaction, userId: string) {
  const events: NotificationEvent[] = [];
  const now = new Date();

  const sent = await tx
    .select({
      id: job_application.id,
      job: { id: job.id, title: job.title, userId: job.userId },
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(
        eq(job_application.userId, userId),
        eq(job_application.status, "applied"),
        isNotDeleted()
      )
    );
  for (const item of sent) {
    await tx
      .update(job_application)
      .set({ status: "withdrawn", withdrawn_at: now, updated_at: now })
      .where(eq(job_application.id, item.id));
    events.push(
      work.applicationWithdrawn(item.job, "A member who closed their account")
    );
  }
  await tx
    .update(job_application)
    .set({ auto_rejected: false })
    .where(eq(job_application.userId, userId));

  const owned = await tx
    .select({ id: job.id, title: job.title, userId: job.userId })
    .from(job)
    .where(and(eq(job.userId, userId), isNotDeleted()));
  for (const target of owned) {
    for (const applicant of await rejectPending(tx, target.id, {
      auto: false,
    })) {
      events.push(applicationRejected(target, applicant, "unavailable"));
    }
    await tx
      .update(job_application)
      .set({ auto_rejected: false })
      .where(eq(job_application.jobId, target.id));
  }
  return events;
}

/**
 * Takes the person's jobs off the site and erases where they were. Jobs someone
 * else has a record of (accepted work or a conversation) stay, closed and
 * private; the rest are deleted. Returns the photos that were on them.
 */
async function retireJobs(tx: Transaction, userId: string) {
  const own = eq(job.userId, userId);
  const sharedHistory = sql`exists (
    select 1 from ${job_application} a
     where a.job_id = "job"."id"
       and (a.accepted_at is not null
         or a.status in ('completed', 'cancelled')
         or exists (select 1 from ${message} m where m.application_id = a.id))
  )`;
  const now = new Date();

  await tx
    .update(job)
    .set({ deleted_at: now })
    .where(and(own, isNull(job.deleted_at), sql`not ${sharedHistory}`));
  const removed = await tx
    .update(job)
    .set({
      is_active: false,
      is_visible: false,
      address: null,
      latitude: null,
      longitude: null,
      updatedAt: now,
    })
    .where(own)
    .returning({ id: job.id });
  if (removed.length === 0) return [];

  const photos = await tx
    .delete(job_image)
    .where(
      inArray(
        job_image.jobId,
        removed.map((row) => row.id)
      )
    )
    .returning({ publicId: job_image.publicId });
  return photos.map((photo) => photo.publicId);
}

/**
 * Takes the old name out of what others have kept: notifications whose text
 * begins with it, and the moderators' log of suspensions.
 */
async function forgetName(tx: Transaction, userId: string) {
  await tx
    .update(notification)
    .set({
      body: sql`${DELETED_NAME}::text || substr(${notification.body}, length(${notification.actorName}) + 1)`,
      actorId: null,
      actorName: null,
    })
    .where(
      and(
        eq(notification.actorId, userId),
        sql`starts_with(${notification.body}, ${notification.actorName})`
      )
    );
  await tx
    .update(admin_action)
    .set({ summary: DELETED_NAME })
    .where(
      and(
        eq(admin_action.targetId, userId),
        inArray(admin_action.action, ["ban_user", "unban_user", "uphold_ban"])
      )
    );
}

async function anonymise(tx: Transaction, userId: string, email: string) {
  await tx
    .update(user)
    .set({
      name: DELETED_NAME,
      // An address that cannot receive anything, and frees the old one
      email: `deleted-${userId}@deleted.invalid`,
      emailVerified: false,
      username: null,
      displayUsername: null,
      phoneNumber: null,
      image: null,
      bio: null,
      location: null,
      latitude: null,
      longitude: null,
      skills: null,
      isAcceptingJobs: false,
      role: "user",
      banned: false,
      banReason: null,
      banExpires: null,
      deletedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(user.id, userId));

  // Signing in, and everything only this person ever saw
  await tx.delete(session).where(eq(session.userId, userId));
  await tx.delete(account).where(eq(account.userId, userId));
  await tx
    .delete(verification)
    .where(
      or(
        like(verification.identifier, `%-otp-${escapeLike(email)}`),
        like(verification.identifier, `change-email-otp-${userId}:%`)
      )
    );
  await tx
    .delete(user_availability)
    .where(eq(user_availability.userId, userId));
  await tx.delete(notification).where(eq(notification.userId, userId));
  await tx.delete(job_favorite).where(eq(job_favorite.userId, userId));
  await tx.delete(appeal).where(eq(appeal.userId, userId));
  await tx
    .delete(block)
    .where(or(eq(block.blockerId, userId), eq(block.blockedId, userId)));
  await tx
    .delete(notification_preference)
    .where(eq(notification_preference.userId, userId));
}

export async function deleteAccount(userId: string, password: string) {
  await requirePassword(userId, password);
  // Work that has already run its course completes first
  await settleCompletions({ userId });

  const { events, photos } = await db.transaction(async (tx) => {
    const [found] = await tx
      .select({ email: user.email, image: user.image, role: user.role })
      .from(user)
      .where(and(eq(user.id, userId), isNull(user.deletedAt)))
      .for("update");
    if (!found) throw conflict("This account has already been deleted.");
    if (found.role === "admin") {
      throw conflict("Administrators cannot delete their own account.");
    }

    await lockInvolvedJobs(tx, userId);
    const open = await openWork(userId, tx);
    if (open.length > 0) {
      const titles = open.map((item) => item.title ?? "a job").join(", ");
      throw conflict(`Finish or cancel this work first: ${titles}`);
    }

    const events = await closePending(tx, userId);
    const photos = await retireJobs(tx, userId);
    const avatar = found.image && publicIdOf(found.image);
    if (avatar) photos.push(avatar);
    await anonymise(tx, userId, found.email);
    await forgetName(tx, userId);
    return { events, photos };
  });

  await notify(events);
  await deleteUnusedPhotos(photos);
}
