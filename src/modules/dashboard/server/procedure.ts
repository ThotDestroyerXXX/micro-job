import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import db from "@/db";
import { job, job_application, user } from "@/db/schema";
import { publicJobColumns, sharedApplicationColumns } from "@/db/selects";
import { settleCompletions } from "@/modules/application/server/settle";
import {
  hasOpenPosition,
  isListed,
  isNotDeleted,
} from "@/modules/job/server/access";
import { and, asc, desc, eq, inArray, ne, sql } from "drizzle-orm";

const normalize = (skill: string) => skill.trim().toLowerCase();

/** The three open jobs whose required skills overlap most with the user's. */
async function getRecommendedJobs(userId: string) {
  const [profile] = await db
    .select({ skills: user.skills })
    .from(user)
    .where(eq(user.id, userId));
  const userSkills = (profile?.skills ?? []).map((s) => normalize(s.name));

  // Scored by the database, so only the three winners are transferred
  const matchScore = userSkills.length
    ? sql<number>`(
        select count(*) from jsonb_array_elements_text(
          case when jsonb_typeof(${job.required_skills}) = 'array'
               then ${job.required_skills} else '[]'::jsonb end
        ) as required(skill)
        where lower(trim(required.skill)) in (${sql.join(
          userSkills.map((skill) => sql`${skill}`),
          sql`, `
        )})
      )`
    : sql<number>`0`;

  const rows = await db
    .select({
      job: publicJobColumns,
      employer: user.name,
      match_score: matchScore.mapWith(Number).as("match_score"),
    })
    .from(job)
    .innerJoin(user, eq(user.id, job.userId))
    .where(and(isListed(), hasOpenPosition, ne(job.userId, userId)))
    .orderBy(sql`match_score desc`, desc(job.createdAt))
    .limit(3);

  return rows.map((row) => {
    const required = row.job.required_skills?.length ?? 0;
    return {
      ...row,
      match_percent: required
        ? Math.round((row.match_score / required) * 100)
        : 0,
    };
  });
}

const applicationColumns = {
  job_application: sharedApplicationColumns,
  job: publicJobColumns,
  employer: user.name,
};

/** The user's own applications, with the job and employer name. */
function applications() {
  return db
    .select(applicationColumns)
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .innerJoin(user, eq(user.id, job.userId));
}

export const dashboardRouter = createTRPCRouter({
  getDashboardData: protectedProcedure.query(async ({ ctx }) => {
    const { userId } = ctx;
    await settleCompletions({ userId });

    const [recentActivity, recommendedJobs, upcomingJobs] = await Promise.all([
      applications()
        .where(and(eq(job_application.userId, userId), isNotDeleted()))
        .orderBy(desc(job_application.applied_at))
        .limit(10),
      getRecommendedJobs(userId),
      applications()
        .where(
          and(
            eq(job_application.userId, userId),
            isNotDeleted(),
            inArray(job_application.status, ["applied", "accepted"])
          )
        )
        .orderBy(asc(job_application.applied_at))
        .limit(10),
    ]);

    return { recentActivity, recommendedJobs, upcomingJobs };
  }),
});
