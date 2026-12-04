import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import db from "@/db";
import { job, user, user_availability } from "@/db/schema";
import { publicJobColumns, publicUserColumns } from "@/db/selects";
import { getReputation } from "@/modules/application/server/queries";
import { hasBlocked } from "@/modules/block/server/blocks";
import { hasOpenPosition, isListed } from "@/modules/job/server/access";

/** So that a page can say the account is gone, not merely "not found". */
export async function isDeletedAccount(userId: string) {
  const [found] = await db
    .select({ deletedAt: user.deletedAt })
    .from(user)
    .where(eq(user.id, userId));
  return !!found?.deletedAt;
}

/**
 * What signed-in members may see about each other. Email, phone number and
 * position are never part of it.
 */
export async function getPublicProfile(
  profileId: string,
  viewer: { id: string; role?: string | null }
) {
  const isAdmin = viewer.role === "admin";
  const [found] = await db
    .select({
      person: {
        ...publicUserColumns,
        skills: user.skills,
        isAcceptingJobs: user.isAcceptingJobs,
      },
      banned: user.banned,
      deletedAt: user.deletedAt,
      role: user.role,
    })
    .from(user)
    .where(eq(user.id, profileId));
  // Suspended accounts are only visible to moderators, deleted ones to nobody
  if (!found || found.deletedAt || (found.banned && !isAdmin)) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Member not found." });
  }

  const [availability, reputation, openJobs] = await Promise.all([
    db
      .select({ day: user_availability.day_of_week })
      .from(user_availability)
      .where(
        and(
          eq(user_availability.userId, profileId),
          eq(user_availability.isBusy, false)
        )
      ),
    getReputation(profileId),
    db
      .select(publicJobColumns)
      .from(job)
      .where(and(eq(job.userId, profileId), isListed(), hasOpenPosition))
      .orderBy(desc(job.createdAt))
      .limit(12),
  ]);

  return {
    person: found.person,
    availableDays: availability.map((row) => row.day),
    reputation,
    openJobs,
    isSelf: viewer.id === profileId,
    blockedByMe: await hasBlocked(viewer.id, profileId),
    viewerId: viewer.id,
    /** Only moderators are told anything here */
    moderation: isAdmin
      ? { banned: !!found.banned, isAdmin: found.role === "admin" }
      : null,
  };
}

export type PublicProfile = Awaited<ReturnType<typeof getPublicProfile>>;
