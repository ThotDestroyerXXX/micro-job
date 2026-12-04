import { and, desc, eq, inArray, isNotNull, or, sql } from "drizzle-orm";
import db from "@/db";
import type { Party } from "@/db/enums";
import { job, job_application, user } from "@/db/schema";
import {
  publicJobColumns,
  publicUserColumns,
  reputationColumns,
  reviewsAreReadable,
  sharedApplicationColumns,
} from "@/db/selects";
import { contactsFor } from "@/modules/chat/server/contacts";
import { isNotDeleted } from "@/modules/job/server/access";
import { describeEngagement, monthlyTotals } from "../utils/engagement";
import { settleCompletions } from "./settle";

/** The user's own applications, newest first. */
export async function listOwnApplications(userId: string) {
  await settleCompletions({ userId });

  const rows = await db
    .select({
      record: job_application,
      application: sharedApplicationColumns,
      job: publicJobColumns,
      employer: publicUserColumns,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .innerJoin(user, eq(user.id, job.userId))
    .where(and(eq(job_application.userId, userId), isNotDeleted()))
    .orderBy(desc(job_application.applied_at))
    .limit(200);

  const contacts = await contactsFor(
    userId,
    rows.map((row) => ({ record: row.record, otherId: row.employer.id }))
  );

  // The stored row holds the other side's hidden review, so it stays here
  return rows.map(({ record, ...item }) => ({
    ...item,
    contact: contacts.get(record.id) ?? null,
    engagement: describeEngagement(
      record,
      item.job.start_date,
      item.job.end_date,
      "worker"
    ),
  }));
}

/** Completed work and what it paid. */
export async function listEarnings(userId: string) {
  await settleCompletions({ userId });

  const rows = await db
    .select({
      applicationId: job_application.id,
      jobId: job.id,
      title: job.title,
      employer: user.name,
      paymentMethod: job.preferred_payment_method,
      completedAt: job_application.completed_at,
      hours: sql<number | null>`${job_application.completion_hours}::float8`,
      amount: sql<number>`coalesce(${job_application.completion_amount}, 0)::float8`,
      receivedAt: job_application.payment_received_at,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .innerJoin(user, eq(user.id, job.userId))
    .where(
      and(
        eq(job_application.userId, userId),
        eq(job_application.status, "completed"),
        isNotNull(job_application.completed_at)
      )
    )
    .orderBy(desc(job_application.completed_at));

  const items = rows.map(({ receivedAt, completedAt, ...row }) => ({
    ...row,
    completedAt: completedAt!,
    received: !!receivedAt,
  }));
  return { items, months: monthlyTotals(items) };
}

/** Reviews that may be read, written about this user. */
async function reviewsAbout(userId: string) {
  const rows = await db
    .select({
      applicationId: job_application.id,
      workerId: job_application.userId,
      ownerId: job.userId,
      jobTitle: job.title,
      byEmployer: job_application.employer_rating,
      employerRemoved: job_application.employer_review_removed_at,
      workerRemoved: job_application.worker_review_removed_at,
      employerText: job_application.employer_review,
      employerAt: job_application.employer_reviewed_at,
      byWorker: job_application.worker_rating,
      workerText: job_application.worker_review,
      workerAt: job_application.worker_reviewed_at,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(
        or(eq(job_application.userId, userId), eq(job.userId, userId)),
        eq(job_application.status, "completed"),
        reviewsAreReadable
      )
    )
    .orderBy(desc(job_application.completed_at))
    .limit(100);

  return rows.flatMap((row) => {
    // The role is the one this user had in that piece of work
    const as: Party = row.workerId === userId ? "worker" : "employer";
    const isWorker = as === "worker";
    const rating = isWorker ? row.byEmployer : row.byWorker;
    const removed = isWorker ? row.employerRemoved : row.workerRemoved;
    if (rating === null || removed) return [];
    return [
      {
        applicationId: row.applicationId,
        as,
        rating,
        text: (isWorker ? row.employerText : row.workerText) ?? "",
        writtenAt: isWorker ? row.employerAt : row.workerAt,
        authorId: isWorker ? row.ownerId : row.workerId,
        jobTitle: row.jobTitle,
      },
    ];
  });
}

/** The user's ratings, counts and received reviews. */
export async function getReputation(userId: string) {
  await settleCompletions({ userId });

  const [[totals], reviews] = await Promise.all([
    db.select(reputationColumns).from(user).where(eq(user.id, userId)),
    reviewsAbout(userId),
  ]);
  const authorIds = [...new Set(reviews.map((review) => review.authorId))];
  const authors = new Map(
    authorIds.length
      ? (
          await db
            .select({ id: user.id, name: user.name })
            .from(user)
            .where(inArray(user.id, authorIds))
        ).map((author) => [author.id, author.name])
      : []
  );

  const side = (as: Party) => {
    const own = reviews.filter((review) => review.as === as);
    const isWorker = as === "worker";
    return {
      rating: isWorker ? totals.rating : totals.employerRating,
      reviews: own.length,
      completed: isWorker
        ? totals.completedAsWorker
        : totals.completedAsEmployer,
      cancelled: isWorker
        ? totals.cancelledAsWorker
        : totals.cancelledAsEmployer,
      /** How many reviews gave 5, 4, 3, 2 and 1 stars */
      stars: [5, 4, 3, 2, 1].map(
        (stars) => own.filter((review) => review.rating === stars).length
      ),
    };
  };

  return {
    worker: side("worker"),
    employer: side("employer"),
    reviews: reviews.map((review) => ({
      ...review,
      author: authors.get(review.authorId) ?? "A member",
    })),
  };
}

export type Reputation = Awaited<ReturnType<typeof getReputation>>;
