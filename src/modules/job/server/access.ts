import { and, count, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import db from "@/db";
import { job, job_application } from "@/db/schema";
import { currentDay } from "@/lib/dates";
import { FILLED_STATUSES } from "../utils/application-rules";

/** Deleted jobs are kept in the database but shown to nobody. */
export const isNotDeleted = () => isNull(job.deleted_at);

/** The person who posted the job has been suspended. "job"."user_id" is spelled
 * out so that the sub-query cannot mistake it for a column of its own. */
export const ownerSuspended = sql<boolean>`exists (
  select 1 from "user" owner where owner.id = "job"."user_id" and owner.banned
)`;

/** Not taken from the public by a moderator, directly or through its owner. */
export const isPublic = () =>
  and(isNull(job.hidden_at), sql`not ${ownerSuspended}`);

/** Jobs that may appear in public listings. */
export function isListed() {
  return and(
    isNotDeleted(),
    isPublic(),
    eq(job.is_visible, true),
    eq(job.is_active, true),
    gte(job.expires_at, currentDay())
  );
}

const filledList = sql.join(
  FILLED_STATUSES.map((status) => sql`${status}`),
  sql`, `
);

/** True while fewer workers have been accepted than the job needs. */
export const hasOpenPosition = sql`(
  select count(*) from ${job_application}
   where ${job_application.jobId} = ${job.id}
     and ${job_application.status} in (${filledList})
) < coalesce(${job.workers_needed}, 1)`;

/** How many of a job's positions are taken. Accepts a transaction. */
export async function countFilledPositions(
  jobId: string,
  executor: Pick<typeof db, "select"> = db
) {
  const [result] = await executor
    .select({ count: count() })
    .from(job_application)
    .where(
      and(
        eq(job_application.jobId, jobId),
        inArray(job_application.status, [...FILLED_STATUSES])
      )
    );
  return result.count;
}

/**
 * The exact address is for the person who posted the job and for workers who
 * were accepted. Everyone else sees the area only.
 */
export async function findExactLocation(
  found: typeof job.$inferSelect,
  viewerId: string | null
) {
  if (!viewerId) return null;
  if (found.userId !== viewerId) {
    const [accepted] = await db
      .select({ id: job_application.id })
      .from(job_application)
      .where(
        and(
          eq(job_application.jobId, found.id),
          eq(job_application.userId, viewerId),
          inArray(job_application.status, [...FILLED_STATUSES])
        )
      )
      .limit(1);
    if (!accepted) return null;
  }
  return {
    address: found.address,
    latitude: found.latitude === null ? null : Number(found.latitude),
    longitude: found.longitude === null ? null : Number(found.longitude),
  };
}

/**
 * Returns the job if the viewer may open it. A private, hidden or suspended job
 * is only available to its owner, to people who already applied, and to
 * moderators.
 */
export async function findViewableJob(
  jobId: string,
  viewerId: string | null,
  viewerRole?: string | null
) {
  const [row] = await db
    .select({ job, suspended: ownerSuspended })
    .from(job)
    .where(and(eq(job.id, jobId), isNotDeleted()))
    .limit(1);
  if (!row) return null;
  const found = { ...row.job, ownerSuspended: row.suspended };

  const restricted =
    found.is_visible === false || !!found.hidden_at || found.ownerSuspended;
  if (!restricted || found.userId === viewerId || viewerRole === "admin") {
    return found;
  }
  if (!viewerId) return null;

  const [application] = await db
    .select({ id: job_application.id })
    .from(job_application)
    .where(
      and(
        eq(job_application.jobId, jobId),
        eq(job_application.userId, viewerId)
      )
    )
    .limit(1);

  return application ? found : null;
}
