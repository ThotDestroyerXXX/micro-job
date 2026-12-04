import {
  baseProcedure,
  createTRPCRouter,
  protectedProcedure,
  verifiedProcedure,
} from "@/trpc/init";
import db from "@/db";
import { z } from "zod";
import {
  job,
  job_favorite,
  job_application,
  user,
  user_availability,
} from "@/db/schema";
import {
  applicantColumns,
  publicJobColumns,
  publicUserColumns,
} from "@/db/selects";
import { randomUUID } from "node:crypto";
import {
  jobApplicationSchema,
  jobInputSchema,
  jobUpdateSchema,
} from "../config/job.config";
import { deleteJob, postJob, setJobOpen, updateJob } from "./manage";
import { jobPhotos } from "@/modules/photo/server/photos";
import {
  countFilledPositions,
  findExactLocation,
  findViewableJob,
  isNotDeleted,
} from "./access";
import { searchJobs } from "./search";
import { decideApplication, submitApplication } from "./applications";
import { FILLED_STATUSES, getClosedReason } from "../utils/application-rules";
import { jobListSchema } from "../config/job-list.config";
import { currentDay } from "@/lib/dates";
import {
  and,
  count,
  desc,
  eq,
  exists,
  inArray,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { TRPCError } from "@trpc/server";

const idSchema = z.string().min(1).max(100);

const jobNotFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "Job not found." });

export const jobRouter = createTRPCRouter({
  createJob: verifiedProcedure
    .input(jobInputSchema)
    .mutation(({ input, ctx }) => postJob(input, ctx.userId)),

  updateJob: protectedProcedure
    .input(jobUpdateSchema)
    .mutation(({ input, ctx }) => updateJob(input, ctx.userId)),

  setJobOpen: protectedProcedure
    .input(z.object({ jobId: idSchema, open: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      await setJobOpen(input.jobId, ctx.userId, input.open);
      return {
        message: input.open
          ? "The job takes applications again"
          : "The job no longer takes applications",
      };
    }),

  deleteJob: protectedProcedure
    .input(z.object({ jobId: idSchema }))
    .mutation(async ({ input, ctx }) => {
      await deleteJob(input.jobId, ctx.userId);
      return { message: "Job deleted" };
    }),

  getAll: baseProcedure
    .input(jobListSchema)
    .query(({ input, ctx }) => searchJobs(input, ctx.userId)),

  /** Jobs the user marked with a heart, including ones that have closed. */
  getSaved: protectedProcedure.query(async ({ ctx }) => {
    const appliedByViewer = db
      .select({ one: sql`1` })
      .from(job_application)
      .where(
        and(
          eq(job_application.jobId, job.id),
          eq(job_application.userId, ctx.userId)
        )
      );

    const rows = await db
      .select({
        job: publicJobColumns,
        user: publicUserColumns,
        filled: sql<number>`(
          select count(*) from ${job_application}
           where ${job_application.jobId} = ${job.id}
             and ${job_application.status} in (${sql.join(
               FILLED_STATUSES.map((status) => sql`${status}`),
               sql`, `
             )})
        )`.mapWith(Number),
      })
      .from(job_favorite)
      .innerJoin(job, eq(job.id, job_favorite.jobId))
      .innerJoin(user, eq(user.id, job.userId))
      .where(
        and(
          eq(job_favorite.userId, ctx.userId),
          isNotDeleted(),
          // The same rule as opening a job: hidden ones stay private
          or(
            ne(job.is_visible, false),
            eq(job.userId, ctx.userId),
            exists(appliedByViewer)
          )
        )
      )
      .orderBy(desc(job_favorite.createdAt))
      .limit(100);

    return rows.map(({ filled, ...item }) => ({
      ...item,
      isSaved: true,
      closedReason: getClosedReason(item.job, filled),
    }));
  }),

  toogleSaveJob: protectedProcedure
    .input(z.object({ jobId: idSchema }))
    .mutation(async ({ input, ctx }) => {
      const { jobId } = input;
      const ownFavorite = and(
        eq(job_favorite.userId, ctx.userId),
        eq(job_favorite.jobId, jobId)
      );

      const removed = await db
        .delete(job_favorite)
        .where(ownFavorite)
        .returning({ id: job_favorite.id });

      if (removed.length > 0) {
        return { jobId, saved: false, message: "Job unsaved successfully" };
      }

      if (!(await findViewableJob(jobId, ctx.userId))) throw jobNotFound();

      await db
        .insert(job_favorite)
        .values({ id: randomUUID(), userId: ctx.userId, jobId })
        .onConflictDoNothing();
      return { jobId, saved: true, message: "Job saved successfully" };
    }),

  getOne: baseProcedure
    .input(z.object({ jobId: idSchema }))
    .query(async ({ input, ctx }) => {
      const { jobId } = input;
      const viewerId = ctx.userId;

      const found = await findViewableJob(jobId, viewerId);
      if (!found) throw jobNotFound();

      // Whether the viewer has a row in a table that links users to jobs
      const viewerHas = (
        table: typeof job_application | typeof job_favorite
      ) =>
        viewerId
          ? db.$count(
              table,
              and(eq(table.jobId, jobId), eq(table.userId, viewerId))
            )
          : sql<number>`0`;

      const [[details], filledPositions, exactLocation, photos] =
        await Promise.all([
          db
            .select({
              job: publicJobColumns,
              owner: publicUserColumns,
              applicationCount: db.$count(
                job_application,
                eq(job_application.jobId, jobId)
              ),
              totalPostedJobs: db.$count(
                job,
                and(eq(job.userId, found.userId), isNotDeleted())
              ),
              totalCompletedJobs: db.$count(
                job_application,
                and(
                  eq(job_application.userId, found.userId),
                  eq(job_application.status, "completed")
                )
              ),
              applied: viewerHas(job_application),
              saved: viewerHas(job_favorite),
            })
            .from(job)
            .innerJoin(user, eq(user.id, job.userId))
            .where(eq(job.id, jobId)),
          countFilledPositions(jobId),
          findExactLocation(found, viewerId),
          jobPhotos(jobId),
        ]);

      return {
        job: details.job,
        exactLocation,
        photos: photos.map((photo) => photo.url),
        user: {
          ...details.owner,
          totalPostedJobs: details.totalPostedJobs,
          totalCompletedJobs: details.totalCompletedJobs,
        },
        applicationCount: details.applicationCount,
        isSaved: Number(details.saved) > 0,
        isApplied: Number(details.applied) > 0,
        closedReason: getClosedReason(found, filledPositions),
      };
    }),

  getOwnJobs: protectedProcedure.query(async ({ ctx }) => {
    const countStatus = (...statuses: string[]) =>
      sql<number>`count(*) filter (where ${job_application.status} in (${sql.join(
        statuses.map((status) => sql`${status}`),
        sql`, `
      )}))`.mapWith(Number);

    const rows = await db
      .select({
        job: job,
        applicationCount: count(job_application.id),
        acceptedCount: countStatus(...FILLED_STATUSES),
        pendingCount: countStatus("applied"),
      })
      .from(job)
      .leftJoin(job_application, eq(job_application.jobId, job.id))
      .where(and(eq(job.userId, ctx.userId), isNotDeleted()))
      .groupBy(job.id)
      .orderBy(desc(job.createdAt));

    const jobs = rows.map(({ job: ownJob, ...counts }) => ({
      ...ownJob,
      ...counts,
    }));

    // The summary is derived from the same rows, without further queries
    const today = currentDay();
    const sum = (pick: (row: (typeof jobs)[number]) => number) =>
      jobs.reduce((total, row) => total + pick(row), 0);

    return {
      jobs,
      summary: {
        totalJobs: jobs.length,
        activeJobs: sum((row) =>
          Number(
            row.is_active !== false &&
              !!row.expires_at &&
              row.expires_at >= today
          )
        ),
        expiredJobs: sum((row) =>
          Number(!!row.expires_at && row.expires_at < today)
        ),
        totalApplicants: sum((row) => row.applicationCount),
        pendingReview: sum((row) => row.pendingCount),
      },
    };
  }),

  getOwnJob: protectedProcedure
    .input(z.object({ jobId: idSchema }))
    .query(async ({ input, ctx }) => {
      const { jobId } = input;

      // Get the job details first
      const jobDetails = await db
        .select()
        .from(job)
        .where(
          and(eq(job.id, jobId), eq(job.userId, ctx.userId), isNotDeleted())
        )
        .execute();

      if (jobDetails.length === 0) throw jobNotFound();

      // Get all applications for this job with user data
      const applications = await db
        .select({
          application: job_application,
          user: applicantColumns,
        })
        .from(job_application)
        .innerJoin(user, eq(job_application.userId, user.id))
        .where(eq(job_application.jobId, jobId))
        .orderBy(desc(job_application.created_at));

      const applicantIds = applications.map((item) => item.user.id);
      const availability = applicantIds.length
        ? await db
            .select({
              userId: user_availability.userId,
              day_of_week: user_availability.day_of_week,
              isBusy: user_availability.isBusy,
            })
            .from(user_availability)
            .where(inArray(user_availability.userId, applicantIds))
        : [];
      const availabilityByUser = Map.groupBy(availability, (row) => row.userId);

      const applicationsWithAvailability = applications.map((item) => ({
        ...item,
        user: {
          ...item.user,
          availability: (availabilityByUser.get(item.user.id) ?? []).map(
            ({ day_of_week, isBusy }) => ({ day_of_week, isBusy })
          ),
        },
      }));

      const countWith = (...statuses: string[]) =>
        applications.filter((item) =>
          statuses.includes(item.application.status ?? "")
        ).length;

      return {
        job: jobDetails[0],
        applications: applicationsWithAvailability,
        applicationCounts: {
          total: applications.length,
          accepted: countWith(...FILLED_STATUSES),
          pending: countWith("applied"),
          rejected: countWith("rejected"),
        },
      };
    }),

  applyToJob: verifiedProcedure
    .input(
      z.object({
        jobId: idSchema,
        coverLetter: jobApplicationSchema.shape.coverLetter,
      })
    )
    .mutation(async ({ input, ctx }) => {
      await submitApplication({ ...input, userId: ctx.userId });
      return { message: "Application submitted successfully" };
    }),

  updateApplicationStatus: protectedProcedure
    .input(
      z.object({
        applicationId: idSchema,
        newStatus: z.enum(["accepted", "rejected"]),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { autoRejected } = await decideApplication({
        applicationId: input.applicationId,
        decision: input.newStatus,
        ownerId: ctx.userId,
      });

      const filledNote = autoRejected
        ? `. The job is full, so ${autoRejected} pending application${autoRejected === 1 ? " was" : "s were"} rejected`
        : "";
      return {
        message: `Application status updated successfully${filledNote}`,
      };
    }),
});
