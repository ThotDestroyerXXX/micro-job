import {
  baseProcedure,
  createTRPCRouter,
  protectedProcedure,
  verifiedProcedure,
} from "@/trpc/init";
import { moreFromEmployer } from "./related";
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
  employerRecordColumns,
  publicJobColumns,
  publicUserColumns,
  sharedApplicationColumns,
} from "@/db/selects";
import { settleCompletions } from "@/modules/application/server/settle";
import { describeEngagement } from "@/modules/application/utils/engagement";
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
  isPublic,
} from "./access";
import { blockedBetween } from "@/modules/block/server/blocks";
import { contactsFor } from "@/modules/chat/server/contacts";
import { searchJobs } from "./search";
import { availabilityOf } from "./availability";
import { availabilityFit, jobDays } from "../utils/availability";
import { decideApplication, submitApplication } from "./applications";
import { FILLED_STATUSES, getClosedReason } from "../utils/application-rules";
import { jobListSchema } from "../config/job-list.config";
import { currentDay } from "@/lib/dates";
import { PAGE_SIZE, pageSchema, toPage } from "@/lib/paging";
import {
  and,
  asc,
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

/** Whether a worker is taking work, and how this job suits their free days. */
async function describeViewer(
  viewerId: string,
  found: Parameters<typeof jobDays>[0]
) {
  const [marked, [person]] = await Promise.all([
    availabilityOf(viewerId),
    db
      .select({ accepting: user.isAcceptingJobs })
      .from(user)
      .where(eq(user.id, viewerId)),
  ]);
  return {
    acceptingJobs: person?.accepting !== false,
    hasAvailability: marked.length > 0,
    fit: availabilityFit(jobDays(found), marked),
  };
}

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
  getSaved: protectedProcedure
    .input(pageSchema)
    .query(async ({ input, ctx }) => {
      const offset = input.cursor ?? 0;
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
            // The same rule as opening a job: restricted ones stay private
            or(
              and(ne(job.is_visible, false), isPublic()),
              eq(job.userId, ctx.userId),
              exists(appliedByViewer)
            )
          )
        )
        .orderBy(desc(job_favorite.createdAt), asc(job.id))
        .limit(PAGE_SIZE + 1)
        .offset(offset);

      const page = toPage(rows, offset);
      return {
        nextCursor: page.nextCursor,
        items: page.items.map(({ filled, ...item }) => ({
          ...item,
          isSaved: true,
          closedReason: getClosedReason(item.job, filled),
        })),
      };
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

      if (!(await findViewableJob(jobId, ctx.userId, ctx.userRole))) {
        throw jobNotFound();
      }

      await db
        .insert(job_favorite)
        .values({ id: randomUUID(), userId: ctx.userId, jobId })
        .onConflictDoNothing();
      return { jobId, saved: true, message: "Job saved successfully" };
    }),

  /** A few other open jobs of whoever posted this one */
  moreFromEmployer: baseProcedure
    .input(z.object({ jobId: idSchema }))
    .query(({ input, ctx }) =>
      moreFromEmployer(input.jobId, ctx.userId, ctx.userRole)
    ),

  getOne: baseProcedure
    .input(z.object({ jobId: idSchema }))
    .query(async ({ input, ctx }) => {
      const { jobId } = input;
      const viewerId = ctx.userId;

      const found = await findViewableJob(jobId, viewerId, ctx.userRole);
      if (!found) throw jobNotFound();
      const isOwner = found.userId === viewerId;

      const viewerSaved = viewerId
        ? db.$count(
            job_favorite,
            and(
              eq(job_favorite.jobId, jobId),
              eq(job_favorite.userId, viewerId)
            )
          )
        : sql<number>`0`;

      const blocked =
        !!viewerId &&
        !isOwner &&
        (await blockedBetween(viewerId, found.userId));
      const [[details], filledPositions, exactLocation, photos, [own], viewer] =
        await Promise.all([
          db
            .select({
              job: publicJobColumns,
              owner: publicUserColumns,
              record: employerRecordColumns,
              applicationCount: db.$count(
                job_application,
                and(
                  eq(job_application.jobId, jobId),
                  ne(job_application.status, "withdrawn")
                )
              ),
              totalPostedJobs: db.$count(
                job,
                and(eq(job.userId, found.userId), isNotDeleted())
              ),
              saved: viewerSaved,
            })
            .from(job)
            .innerJoin(user, eq(user.id, job.userId))
            .where(eq(job.id, jobId)),
          countFilledPositions(jobId),
          findExactLocation(found, viewerId),
          jobPhotos(jobId),
          viewerId
            ? db
                .select({
                  id: job_application.id,
                  status: job_application.status,
                })
                .from(job_application)
                .where(
                  and(
                    eq(job_application.jobId, jobId),
                    eq(job_application.userId, viewerId)
                  )
                )
            : Promise.resolve([]),
          viewerId && !isOwner ? describeViewer(viewerId, found) : null,
        ]);

      return {
        job: details.job,
        exactLocation,
        photos: photos.map((photo) => photo.url),
        user: {
          ...details.owner,
          ...details.record,
          totalPostedJobs: details.totalPostedJobs,
        },
        applicationCount: details.applicationCount,
        isSaved: Number(details.saved) > 0,
        /** The viewer's own application, if they ever sent one */
        applicationStatus: own?.status ?? null,
        applicationId: own?.id ?? null,
        /** What the viewer, as a possible worker, should know */
        viewer,
        /** Set while a moderator keeps the job from the public */
        moderation: found.hidden_at
          ? {
              reason:
                isOwner || ctx.userRole === "admin"
                  ? found.hidden_reason
                  : null,
            }
          : null,
        // A block looks like a job that is simply not available
        closedReason:
          found.ownerSuspended || blocked
            ? ("removed" as const)
            : getClosedReason(found, filledPositions),
      };
    }),

  getOwnJobs: protectedProcedure.query(async ({ ctx }) => {
    await settleCompletions({ userId: ctx.userId });

    const countStatus = (...statuses: string[]) =>
      sql<number>`count(*) filter (where ${job_application.status} in (${sql.join(
        statuses.map((status) => sql`${status}`),
        sql`, `
      )}))`.mapWith(Number);

    const rows = await db
      .select({
        job: job,
        applicationCount:
          sql<number>`count(${job_application.id}) filter (where ${job_application.status} <> 'withdrawn')`.mapWith(
            Number
          ),
        acceptedCount: countStatus(...FILLED_STATUSES),
        pendingCount: countStatus("applied"),
        /** Accepted and not yet completed */
        workingCount: countStatus("accepted"),
        /** Ever accepted: such a job has a history and cannot be deleted */
        historyCount: count(job_application.accepted_at),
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
      await settleCompletions({ userId: ctx.userId });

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
      const rows = await db
        .select({
          record: job_application,
          application: sharedApplicationColumns,
          user: applicantColumns,
        })
        .from(job_application)
        .innerJoin(user, eq(job_application.userId, user.id))
        .where(
          and(
            eq(job_application.jobId, jobId),
            ne(job_application.status, "withdrawn")
          )
        )
        .orderBy(desc(job_application.created_at));
      // The stored row holds the worker's hidden review, so it stays here
      const contacts = await contactsFor(
        ctx.userId,
        rows.map(({ record }) => ({ record, otherId: record.userId }))
      );
      const applications = rows.map(({ record, ...item }) => ({
        ...item,
        contact: contacts.get(record.id) ?? null,
        engagement: describeEngagement(
          record,
          jobDetails[0].start_date,
          jobDetails[0].end_date,
          "employer"
        ),
      }));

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
          working: countWith("accepted"),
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
