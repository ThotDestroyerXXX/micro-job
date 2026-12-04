import {
  baseProcedure,
  createTRPCRouter,
  protectedProcedure,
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
import { applicantColumns, publicUserColumns } from "@/db/selects";
import { randomUUID } from "node:crypto";
import { jobApplicationSchema, jobInputSchema } from "../config/job.config";
import { findViewableJob, hasOpenPosition, isListed } from "./access";
import { time } from "drizzle-orm/pg-core";
import { and, eq, count, gt, desc, lt, inArray, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";

const idSchema = z.string().min(1).max(100);

const jobNotFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "Job not found." });

export const jobRouter = createTRPCRouter({
  createJob: protectedProcedure
    .input(jobInputSchema)
    .mutation(async ({ input, ctx }) => {
      const {
        title,
        category,
        job_type,
        short_description,
        description,
        location_type,
        address,
        latitude,
        longitude,
        start_date,
        end_date,
        schedule,
        required_skills,
        experience_level,
        requirements,
        pay_amount,
        pay_type,
        preferred_payment_method,
        workers_needed,
        is_visible,
        expires_at,
        is_active,
        image,
      } = input;
      const jobId = randomUUID();
      await db
        .insert(job)
        .values({
          id: jobId,
          userId: ctx.userId,
          title,
          category,
          job_type,
          short_description,
          description,
          location_type,
          address,
          latitude: latitude?.toString(),
          longitude: longitude?.toString(),
          start_date: start_date?.toISOString().split("T")[0],
          end_date: end_date?.toISOString().split("T")[0],
          schedule: schedule.map((s) => ({
            day: s.day,
            startTime: s.start_time as unknown as typeof time & {
              precision: 4;
            },
            endTime: s.end_time as unknown as typeof time & { precision: 4 },
          })),
          required_skills: required_skills,
          experience_level,
          requirements,
          pay_amount: pay_amount.toString(),
          pay_type,
          preferred_payment_method,
          workers_needed: workers_needed,
          is_visible,
          expires_at: expires_at.toISOString().split("T")[0],
          is_active,
          image: image,
        })
        .execute();
      return { jobId };
    }),

  getAll: baseProcedure.query(async ({ ctx }) => {
    const viewerId = ctx.userId;

    const jobs = await db
      .select({
        job: job,
        user: publicUserColumns,
        savedId: job_favorite.id,
        applicationCount: count(job_application.id),
      })
      .from(job)
      .innerJoin(user, eq(job.userId, user.id))
      .leftJoin(
        job_favorite,
        and(
          eq(job_favorite.jobId, job.id),
          viewerId ? eq(job_favorite.userId, viewerId) : sql`false`
        )
      )
      .leftJoin(job_application, eq(job_application.jobId, job.id))
      .where(isListed())
      .groupBy(job.id, user.id, job_favorite.id)
      .having(hasOpenPosition);

    return jobs.map(({ savedId, ...item }) => ({
      ...item,
      isSaved: !!savedId,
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
        return { jobId, message: "Job unsaved successfully" };
      }

      if (!(await findViewableJob(jobId, ctx.userId))) throw jobNotFound();

      await db
        .insert(job_favorite)
        .values({ id: randomUUID(), userId: ctx.userId, jobId })
        .onConflictDoNothing();
      return { jobId, message: "Job saved successfully" };
    }),

  getOne: baseProcedure
    .input(z.object({ jobId: idSchema }))
    .query(async ({ input, ctx }) => {
      const { jobId } = input;
      const viewerId = ctx.userId;

      const found = await findViewableJob(jobId, viewerId);
      if (!found) throw jobNotFound();

      const ownApplication = viewerId
        ? db
            .select({ id: job_application.id })
            .from(job_application)
            .where(
              and(
                eq(job_application.jobId, jobId),
                eq(job_application.userId, viewerId)
              )
            )
            .limit(1)
        : Promise.resolve([]);
      const ownFavorite = viewerId
        ? db
            .select({ id: job_favorite.id })
            .from(job_favorite)
            .where(
              and(
                eq(job_favorite.jobId, jobId),
                eq(job_favorite.userId, viewerId)
              )
            )
            .limit(1)
        : Promise.resolve([]);

      const [
        [owner],
        [applications],
        [postedJobs],
        [completedJobs],
        applied,
        saved,
      ] = await Promise.all([
        db
          .select(publicUserColumns)
          .from(user)
          .where(eq(user.id, found.userId)),
        db
          .select({ count: count() })
          .from(job_application)
          .where(eq(job_application.jobId, jobId)),
        db
          .select({ count: count() })
          .from(job)
          .where(eq(job.userId, found.userId)),
        db
          .select({ count: count() })
          .from(job_application)
          .where(
            and(
              eq(job_application.userId, found.userId),
              eq(job_application.status, "completed")
            )
          ),
        ownApplication,
        ownFavorite,
      ]);

      return {
        job: found,
        user: {
          ...owner,
          totalPostedJobs: postedJobs.count,
          totalCompletedJobs: completedJobs.count,
        },
        applicationCount: applications.count,
        isSaved: saved.length > 0,
        isApplied: applied.length > 0,
      };
    }),

  getOwnJobs: protectedProcedure.query(async ({ ctx }) => {
    const currentDate = new Date().toISOString().split("T")[0];

    // Get jobs with application counts - ONLY for jobs posted by the authenticated user
    const jobs = await db
      .select({
        job: job,
        applicationCount: count(job_application.id),
      })
      .from(job)
      .leftJoin(job_application, eq(job_application.jobId, job.id))
      .where(eq(job.userId, ctx.userId)) // Filter by user's own jobs
      .groupBy(job.id)
      .orderBy(desc(job.createdAt))
      .execute();

    // For each job, get accepted and pending counts
    const jobsWithCounts = await Promise.all(
      jobs.map(async (jobItem) => {
        const [acceptedCount, pendingCount] = await Promise.all([
          // Count accepted applications
          db
            .select({ count: count() })
            .from(job_application)
            .where(
              and(
                eq(job_application.jobId, jobItem.job.id),
                eq(job_application.status, "accepted")
              )
            )
            .execute(),

          // Count pending applications (status = "applied")
          db
            .select({ count: count() })
            .from(job_application)
            .where(
              and(
                eq(job_application.jobId, jobItem.job.id),
                eq(job_application.status, "applied")
              )
            )
            .execute(),
        ]);

        return {
          ...jobItem.job,
          applicationCount: jobItem.applicationCount || 0,
          acceptedCount: acceptedCount[0]?.count || 0,
          pendingCount: pendingCount[0]?.count || 0,
        };
      })
    );

    // Get summary statistics in parallel
    const [
      totalJobsCount,
      activeJobsCount,
      expiredJobsCount,
      totalApplicantsCount,
      pendingReviewCount,
    ] = await Promise.all([
      // Total jobs posted
      db
        .select({ count: count() })
        .from(job)
        .where(eq(job.userId, ctx.userId))
        .execute(),

      // Active jobs count
      db
        .select({ count: count() })
        .from(job)
        .where(and(eq(job.userId, ctx.userId), gt(job.expires_at, currentDate)))
        .execute(),

      // Expired jobs count
      db
        .select({ count: count() })
        .from(job)
        .where(and(eq(job.userId, ctx.userId), lt(job.expires_at, currentDate)))
        .execute(),

      // Total applicants across all jobs
      db
        .select({ count: count() })
        .from(job_application)
        .innerJoin(job, eq(job.id, job_application.jobId))
        .where(eq(job.userId, ctx.userId))
        .execute(),

      // Pending applications (status = "applied")
      db
        .select({ count: count() })
        .from(job_application)
        .innerJoin(job, eq(job.id, job_application.jobId))
        .where(
          and(eq(job.userId, ctx.userId), eq(job_application.status, "applied"))
        )
        .execute(),
    ]);

    return {
      jobs: jobsWithCounts,
      summary: {
        totalJobs: totalJobsCount[0]?.count || 0,
        activeJobs: activeJobsCount[0]?.count || 0,
        expiredJobs: expiredJobsCount[0]?.count || 0,
        totalApplicants: totalApplicantsCount[0]?.count || 0,
        pendingReview: pendingReviewCount[0]?.count || 0,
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
        .where(and(eq(job.id, jobId), eq(job.userId, ctx.userId)))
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
        .orderBy(desc(job_application.created_at))
        .execute();

      // Get user availability for each applicant
      const applicationsWithAvailability = await Promise.all(
        applications.map(async (app) => {
          const availability = await db
            .select({
              day_of_week: user_availability.day_of_week,
              isBusy: user_availability.isBusy,
            })
            .from(user_availability)
            .where(eq(user_availability.userId, app.user.id))
            .execute();

          return {
            ...app,
            user: {
              ...app.user,
              availability: availability,
            },
          };
        })
      );

      // Get application counts
      const [totalCount, acceptedCount, pendingCount, rejectedCount] =
        await Promise.all([
          // Total applications
          db
            .select({ count: count() })
            .from(job_application)
            .where(eq(job_application.jobId, jobId))
            .execute(),

          // Accepted applications
          db
            .select({ count: count() })
            .from(job_application)
            .where(
              and(
                eq(job_application.jobId, jobId),
                eq(job_application.status, "accepted")
              )
            )
            .execute(),

          // Pending applications (status = "applied")
          db
            .select({ count: count() })
            .from(job_application)
            .where(
              and(
                eq(job_application.jobId, jobId),
                eq(job_application.status, "applied")
              )
            )
            .execute(),

          // Rejected applications
          db
            .select({ count: count() })
            .from(job_application)
            .where(
              and(
                eq(job_application.jobId, jobId),
                eq(job_application.status, "rejected")
              )
            )
            .execute(),
        ]);

      return {
        job: jobDetails[0],
        applications: applicationsWithAvailability,
        applicationCounts: {
          total: totalCount[0]?.count || 0,
          accepted: acceptedCount[0]?.count || 0,
          pending: pendingCount[0]?.count || 0,
          rejected: rejectedCount[0]?.count || 0,
        },
      };
    }),

  applyToJob: protectedProcedure
    .input(
      z.object({
        jobId: idSchema,
        coverLetter: jobApplicationSchema.shape.coverLetter,
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { jobId, coverLetter } = input;

      if (!(await findViewableJob(jobId, ctx.userId))) throw jobNotFound();

      // Check if the user has already applied to this job
      const existingApplication = await db
        .select()
        .from(job_application)
        .where(
          and(
            eq(job_application.jobId, jobId),
            eq(job_application.userId, ctx.userId)
          )
        )
        .execute();

      if (existingApplication.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "You have already applied to this job.",
        });
      }

      // Create a new application
      await db
        .insert(job_application)
        .values({
          id: randomUUID(),
          userId: ctx.userId,
          jobId: jobId,
          application_reason: coverLetter,
          status: "applied", // Default status when applying
        })
        .execute();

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
      const { applicationId, newStatus } = input;

      // Only applications on jobs posted by the current user may be changed
      const ownJobIds = db
        .select({ id: job.id })
        .from(job)
        .where(eq(job.userId, ctx.userId));

      const updated = await db
        .update(job_application)
        .set({ status: newStatus, accepted_at: new Date() })
        .where(
          and(
            eq(job_application.id, applicationId),
            inArray(job_application.jobId, ownJobIds)
          )
        )
        .returning({ id: job_application.id });

      if (updated.length === 0) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Application not found.",
        });
      }

      return { message: "Application status updated successfully" };
    }),
});
