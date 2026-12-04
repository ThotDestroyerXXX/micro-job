import { and, count, eq, gte, inArray, sql } from "drizzle-orm";
import db from "@/db";
import { job, job_application } from "@/db/schema";
import { currentDay } from "@/lib/dates";
import { FILLED_STATUSES } from "../utils/application-rules";

/** Jobs that may appear in public listings. */
export function isListed() {
  return and(
    eq(job.is_visible, true),
    eq(job.is_active, true),
    gte(job.expires_at, currentDay())
  );
}

const filledList = sql.join(
  FILLED_STATUSES.map((status) => sql`${status}`),
  sql`, `
);

/**
 * For queries grouped by job and joined to its applications: true while fewer
 * workers have been accepted than the job needs.
 */
export const hasOpenPosition = sql`count(${job_application.id}) filter (where ${job_application.status} in (${filledList})) < coalesce(${job.workers_needed}, 1)`;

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
 * Returns the job if the viewer may open it. A job that is not publicly visible
 * is only available to its owner and to people who already applied.
 */
export async function findViewableJob(jobId: string, viewerId: string | null) {
  const [found] = await db.select().from(job).where(eq(job.id, jobId)).limit(1);
  if (!found) return null;
  if (found.is_visible !== false || found.userId === viewerId) return found;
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
