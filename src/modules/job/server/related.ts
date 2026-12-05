/** Jobs shown beside another one. */
import { and, asc, desc, eq, ne } from "drizzle-orm";
import db from "@/db";
import { job } from "@/db/schema";
import { publicJobColumns } from "@/db/selects";
import { blockedBetween } from "@/modules/block/server/blocks";
import { findViewableJob, hasOpenPosition, isListed } from "./access";

const SHOWN = 3;

/**
 * Other jobs of the same person that anyone could find and apply to. Nothing for
 * a job the viewer may not open, or between people who block each other.
 */
export async function moreFromEmployer(
  jobId: string,
  viewerId: string | null,
  viewerRole: string | null
) {
  const found = await findViewableJob(jobId, viewerId, viewerRole);
  if (!found) return [];
  if (
    viewerId &&
    viewerId !== found.userId &&
    (await blockedBetween(viewerId, found.userId))
  ) {
    return [];
  }

  return db
    .select(publicJobColumns)
    .from(job)
    .where(
      and(
        eq(job.userId, found.userId),
        ne(job.id, jobId),
        isListed(),
        hasOpenPosition
      )
    )
    .orderBy(desc(job.createdAt), asc(job.id))
    .limit(SHOWN);
}
