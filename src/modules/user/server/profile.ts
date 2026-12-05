import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq } from "drizzle-orm";
import db from "@/db";
import { job, user, user_availability } from "@/db/schema";
import { publicJobColumns, publicUserColumns } from "@/db/selects";
import { PAGE_SIZE, toPage } from "@/lib/paging";
import {
  getReputation,
  listReviews,
} from "@/modules/application/server/queries";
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

/** The jobs someone has open, the newest first. */
async function openJobsOf(userId: string, cursor?: number | null) {
  const offset = cursor ?? 0;
  const rows = await db
    .select(publicJobColumns)
    .from(job)
    .where(and(eq(job.userId, userId), isListed(), hasOpenPosition))
    .orderBy(desc(job.createdAt), asc(job.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return toPage(rows, offset);
}

type Viewer = { id: string; role?: string | null };

/**
 * The member, if the viewer may see them: suspended accounts are only visible
 * to moderators, deleted ones to nobody.
 */
async function findVisibleMember(profileId: string, viewer: Viewer) {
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
  if (!found || found.deletedAt || (found.banned && viewer.role !== "admin")) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Member not found." });
  }
  return found;
}

export async function moreReviews(
  profileId: string,
  viewer: Viewer,
  cursor?: number | null
) {
  await findVisibleMember(profileId, viewer);
  return listReviews(profileId, cursor);
}

export async function moreOpenJobs(
  profileId: string,
  viewer: Viewer,
  cursor?: number | null
) {
  await findVisibleMember(profileId, viewer);
  return openJobsOf(profileId, cursor);
}

/**
 * What signed-in members may see about each other. Email, phone number and
 * position are never part of it.
 */
export async function getPublicProfile(profileId: string, viewer: Viewer) {
  const isAdmin = viewer.role === "admin";
  const found = await findVisibleMember(profileId, viewer);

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
    openJobsOf(profileId),
  ]);

  return {
    person: found.person,
    availableDays: availability.map((row) => row.day),
    reputation,
    openJobs: openJobs.items,
    /** Where the next page of open jobs starts, if there is one */
    moreOpenJobs: openJobs.nextCursor,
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
