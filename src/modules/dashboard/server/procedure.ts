import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { availabilityOf, fitsDays } from "@/modules/job/server/availability";
import { kilometresFrom } from "@/modules/job/server/search";
import {
  availabilityFit,
  freeDays,
  jobDays,
} from "@/modules/job/utils/availability";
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
import { FILLED_STATUSES } from "@/modules/job/utils/application-rules";
import { getJobStatus } from "@/modules/job/utils/job-status";
import { and, asc, desc, eq, ne, notExists, or, sql, SQL } from "drizzle-orm";
import { currentDay } from "@/lib/dates";
import { nextWork, shiftDay, workDates } from "../utils/work-dates";
import { listNeededActions } from "./needs-action";

const normalize = (skill: string) => skill.trim().toLowerCase();

/** How far from the profile's place a recommended job may be. */
const NEARBY_KM = 50;
const RECOMMENDED = 3;
/** How many rows each list of the dashboard shows. */
const LISTED = 5;
/** How far back the calendar still marks work. */
const MARKED_BACK = 62;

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
  const availability = await availabilityOf(userId);
  const free = freeDays(availability);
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
        matchedSkills: score,
        requiredSkills: required,
        fits: !!availabilityFit(jobDays(row.job), availability)?.fits,
      };
    }),
  };
}

/** Nothing applied for and nothing posted yet. */
async function isNewMember(userId: string) {
  const [applied, posted] = await Promise.all([
    db
      .select({ id: job_application.id })
      .from(job_application)
      .where(eq(job_application.userId, userId))
      .limit(1),
    db
      .select({ id: job.id })
      .from(job)
      .where(and(eq(job.userId, userId), isNotDeleted()))
      .limit(1),
  ]);
  return applied.length === 0 && posted.length === 0;
}

const applicationColumns = {
  job_application: sharedApplicationColumns,
  job: publicJobColumns,
  employer: user.name,
};

/** The user's own applications that match, with the job and employer name. */
function ownApplications(userId: string, where: SQL) {
  return db
    .select(applicationColumns)
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .innerJoin(user, eq(user.id, job.userId))
    .where(and(eq(job_application.userId, userId), isNotDeleted(), where))
    .orderBy(desc(job_application.applied_at), asc(job_application.id));
}

/**
 * Accepted work that is not completed: what comes next first, then what is over
 * but still open. Also every day of it, for the calendar.
 */
async function getUpcoming(userId: string, now = new Date()) {
  await settleCompletions({ userId });
  const rows = await ownApplications(
    userId,
    eq(job_application.status, "accepted")
  );
  const items = rows
    .map((row) => ({ ...row, next: nextWork(row.job, now) }))
    .sort((a, b) => {
      if (!a.next.date !== !b.next.date) return a.next.date ? -1 : 1;
      const when = (item: typeof a) =>
        item.next.date ?? item.job.start_date ?? "";
      return when(a).localeCompare(when(b));
    });

  const from = shiftDay(currentDay(now), -MARKED_BACK);
  const marked = new Set(rows.flatMap((row) => workDates(row.job, from)));

  return {
    items: items.slice(0, LISTED),
    workDates: [...marked].sort(),
  };
}

/**
 * The jobs this member posted that still need looking after: taking
 * applications, or with someone waiting or working.
 */
async function getPostedJobs(userId: string) {
  await settleCompletions({ userId });

  const countStatus = (...statuses: string[]) =>
    sql<number>`count(*) filter (where ${job_application.status} in (${sql.join(
      statuses.map((status) => sql`${status}`),
      sql`, `
    )}))`.mapWith(Number);
  const pending = countStatus("applied");
  const working = countStatus("accepted");
  const today = currentDay();

  const rows = await db
    .select({
      id: job.id,
      title: job.title,
      expiresAt: job.expires_at,
      endDate: job.end_date,
      isActive: job.is_active,
      hiddenAt: job.hidden_at,
      workersNeeded: job.workers_needed,
      filled: countStatus(...FILLED_STATUSES),
      pending,
      working,
    })
    .from(job)
    .leftJoin(job_application, eq(job_application.jobId, job.id))
    .where(and(eq(job.userId, userId), isNotDeleted()))
    .groupBy(job.id)
    .having(
      sql`(${job.is_active} is not false and ${job.expires_at} >= ${today})
        or ${pending} > 0 or ${working} > 0`
    )
    .orderBy(sql`${pending} desc`, asc(job.expires_at), asc(job.id))
    .limit(LISTED);

  return {
    items: rows.map(({ endDate, isActive, hiddenAt, ...row }) => ({
      ...row,
      hidden: !!hiddenAt,
      status: getJobStatus(
        row.expiresAt,
        endDate,
        row.filled,
        isActive,
        row.working
      ).status,
    })),
  };
}

export const dashboardRouter = createTRPCRouter({
  getDashboardData: protectedProcedure.query(async ({ ctx }) => {
    const [recommended, isNew] = await Promise.all([
      getRecommendedJobs(ctx.userId),
      isNewMember(ctx.userId),
    ]);
    return { recommended, isNew };
  }),

  needsAction: protectedProcedure.query(async ({ ctx }) => ({
    items: await listNeededActions(ctx.userId),
  })),

  upcoming: protectedProcedure.query(({ ctx }) => getUpcoming(ctx.userId)),

  /** The latest applications; accepted work is listed as upcoming */
  recentActivity: protectedProcedure.query(async ({ ctx }) => {
    await settleCompletions({ userId: ctx.userId });
    const items = await ownApplications(
      ctx.userId,
      ne(job_application.status, "accepted")
    ).limit(LISTED);
    return { items };
  }),

  postedJobs: protectedProcedure.query(({ ctx }) => getPostedJobs(ctx.userId)),
});
