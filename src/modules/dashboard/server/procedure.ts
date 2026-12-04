import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { availabilityOf, fitsDays } from "@/modules/job/server/availability";
import { kilometresFrom } from "@/modules/job/server/search";
import { freeDays } from "@/modules/job/utils/availability";
import db from "@/db";
import { notBlocked } from "@/modules/block/server/blocks";
import { job, job_application, user } from "@/db/schema";
import { publicJobColumns, sharedApplicationColumns } from "@/db/selects";
import { settleCompletions } from "@/modules/application/server/settle";
import {
  hasOpenPosition,
  isListed,
  isNotDeleted,
} from "@/modules/job/server/access";
import { and, asc, desc, eq, ne, notExists, or, sql } from "drizzle-orm";

const normalize = (skill: string) => skill.trim().toLowerCase();

/** How far from the profile's place a recommended job may be. */
const NEARBY_KM = 50;
const RECOMMENDED = 3;

/**
 * Open jobs the user has not applied to: near the place on their profile (or
 * remote), the best skill matches first, then those on their free days, then
 * the closest. When few share a skill, the nearest or newest fill the list.
 */
async function getRecommendedJobs(userId: string) {
  const [profile] = await db
    .select({
      skills: user.skills,
      latitude: user.latitude,
      longitude: user.longitude,
      accepting: user.isAcceptingJobs,
    })
    .from(user)
    .where(eq(user.id, userId));
  if (profile?.accepting === false) return { paused: true, jobs: [] };

  const userSkills = (profile?.skills ?? []).map((s) => normalize(s.name));
  const free = freeDays(await availabilityOf(userId));
  const near =
    profile?.latitude != null && profile.longitude != null
      ? {
          latitude: Number(profile.latitude),
          longitude: Number(profile.longitude),
        }
      : null;
  const distance = near
    ? kilometresFrom(near)
    : sql<number | null>`null::float8`;

  // Scored by the database, so only the winners are transferred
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

  const applied = db
    .select({ one: sql`1` })
    .from(job_application)
    .where(
      and(eq(job_application.jobId, job.id), eq(job_application.userId, userId))
    );

  const rows = await db
    .select({
      job: publicJobColumns,
      employer: user.name,
      score: matchScore.mapWith(Number).as("match_score"),
      distanceKm: distance.mapWith(Number).as("distance_km"),
    })
    .from(job)
    .innerJoin(user, eq(user.id, job.userId))
    .where(
      and(
        isListed(),
        hasOpenPosition,
        ne(job.userId, userId),
        notExists(applied),
        notBlocked(sql`"job"."user_id"`, userId),
        near
          ? or(
              eq(job.location_type, "remote"),
              sql`${distance} <= ${NEARBY_KM}`
            )
          : undefined
      )
    )
    .orderBy(
      ...[
        sql`match_score desc`,
        free.length > 0 ? sql`${fitsDays(free)} desc` : null,
        near ? sql`distance_km asc nulls last` : null,
        desc(job.createdAt),
      ].filter((order) => order !== null)
    )
    .limit(RECOMMENDED);

  return {
    paused: false,
    jobs: rows.map(({ score, ...row }) => {
      const required = row.job.required_skills?.length ?? 0;
      return {
        ...row,
        /** Null when no skill is shared */
        matchPercent: score > 0 ? Math.round((score / required) * 100) : null,
      };
    }),
  };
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

    const [recentActivity, recommended, upcomingJobs] = await Promise.all([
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
            // Accepted work that is not completed, the soonest first
            eq(job_application.status, "accepted")
          )
        )
        .orderBy(asc(job.start_date), asc(job_application.applied_at))
        .limit(10),
    ]);

    return { recentActivity, recommended, upcomingJobs };
  }),
});
