import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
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
import { PAGE_SIZE, toPage } from "@/lib/paging";
import { contactsFor } from "@/modules/chat/server/contacts";
import { isNotDeleted } from "@/modules/job/server/access";
import {
  APPLICATION_TABS,
  ApplicationTab,
  REVIEWS_PER_PAGE,
} from "../config/lists";
import { describeEngagement, monthlyTotals } from "../utils/engagement";
import { settleCompletions } from "./settle";

/** How many applications each tab holds. */
async function countByTab(userId: string) {
  const rows = await db
    .select({ status: job_application.status, total: count() })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(and(eq(job_application.userId, userId), isNotDeleted()))
    .groupBy(job_application.status);

  return Object.fromEntries(
    APPLICATION_TABS.map((tab) => [
      tab.id,
      rows
        .filter(
          (row) =>
            !tab.statuses ||
            (tab.statuses as readonly string[]).includes(row.status ?? "")
        )
        .reduce((sum, row) => sum + row.total, 0),
    ])
  ) as Record<ApplicationTab, number>;
}

/** The user's own applications, newest first, a tab and a page at a time. */
export async function listOwnApplications(
  userId: string,
  { tab, cursor }: { tab: ApplicationTab; cursor?: number | null }
) {
  await settleCompletions({ userId });
  const offset = cursor ?? 0;
  const statuses = APPLICATION_TABS.find((item) => item.id === tab)!.statuses;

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
    .where(
      and(
        eq(job_application.userId, userId),
        isNotDeleted(),
        statuses ? inArray(job_application.status, [...statuses]) : undefined
      )
    )
    .orderBy(desc(job_application.applied_at), asc(job_application.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);

  const page = toPage(rows, offset);
  const [contacts, counts] = await Promise.all([
    contactsFor(
      userId,
      page.items.map((row) => ({
        record: row.record,
        otherId: row.employer.id,
      }))
    ),
    countByTab(userId),
  ]);

  return {
    nextCursor: page.nextCursor,
    counts,
    // The stored row holds the other side's hidden review, so it stays here
    items: page.items.map(({ record, ...item }) => ({
      ...item,
      contact: contacts.get(record.id) ?? null,
      engagement: describeEngagement(
        record,
        item.job.start_date,
        item.job.end_date,
        "worker"
      ),
    })),
  };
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

/** Work in which this user was reviewed, and the review may be read. */
function reviewedWork(userId: string) {
  return {
    asWorker: and(
      eq(job_application.userId, userId),
      isNotNull(job_application.employer_rating),
      isNull(job_application.employer_review_removed_at)
    ),
    asEmployer: and(
      eq(job.userId, userId),
      isNotNull(job_application.worker_rating),
      isNull(job_application.worker_review_removed_at)
    ),
    readable: and(eq(job_application.status, "completed"), reviewsAreReadable),
  };
}

/** Reviews written about this user, the latest work first. */
export async function listReviews(userId: string, cursor?: number | null) {
  const offset = cursor ?? 0;
  const about = reviewedWork(userId);
  const rows = await db
    .select({
      applicationId: job_application.id,
      workerId: job_application.userId,
      ownerId: job.userId,
      jobTitle: job.title,
      byEmployer: job_application.employer_rating,
      employerText: job_application.employer_review,
      employerAt: job_application.employer_reviewed_at,
      byWorker: job_application.worker_rating,
      workerText: job_application.worker_review,
      workerAt: job_application.worker_reviewed_at,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(and(about.readable, or(about.asWorker, about.asEmployer)))
    .orderBy(desc(job_application.completed_at), asc(job_application.id))
    .limit(REVIEWS_PER_PAGE + 1)
    .offset(offset);
  const page = toPage(rows, offset, REVIEWS_PER_PAGE);

  const reviews = page.items.map((row) => {
    // The role is the one this user had in that piece of work
    const as: Party = row.workerId === userId ? "worker" : "employer";
    const isWorker = as === "worker";
    return {
      applicationId: row.applicationId,
      as,
      rating: (isWorker ? row.byEmployer : row.byWorker)!,
      text: (isWorker ? row.employerText : row.workerText) ?? "",
      writtenAt: isWorker ? row.employerAt : row.workerAt,
      authorId: isWorker ? row.ownerId : row.workerId,
      jobTitle: row.jobTitle,
    };
  });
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

  return {
    nextCursor: page.nextCursor,
    items: reviews.map((review) => ({
      ...review,
      author: authors.get(review.authorId) ?? "A member",
    })),
  };
}

export type ReviewPage = Awaited<ReturnType<typeof listReviews>>;

/** How many readable reviews gave each number of stars, counted in full. */
async function countStars(userId: string, as: Party) {
  const about = reviewedWork(userId);
  const rating =
    as === "worker"
      ? job_application.employer_rating
      : job_application.worker_rating;
  const rows = await db
    .select({ rating, total: count() })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(about.readable, as === "worker" ? about.asWorker : about.asEmployer)
    )
    .groupBy(rating);
  /** 5, 4, 3, 2 and 1 stars */
  return [5, 4, 3, 2, 1].map(
    (stars) => rows.find((row) => row.rating === stars)?.total ?? 0
  );
}

/** The user's ratings and counts, with the first page of their reviews. */
export async function getReputation(userId: string) {
  await settleCompletions({ userId });

  const [[totals], page, workerStars, employerStars] = await Promise.all([
    db.select(reputationColumns).from(user).where(eq(user.id, userId)),
    listReviews(userId),
    countStars(userId, "worker"),
    countStars(userId, "employer"),
  ]);

  const side = (as: Party) => {
    const isWorker = as === "worker";
    const stars = isWorker ? workerStars : employerStars;
    return {
      rating: isWorker ? totals.rating : totals.employerRating,
      reviews: stars.reduce((sum, total) => sum + total, 0),
      completed: isWorker
        ? totals.completedAsWorker
        : totals.completedAsEmployer,
      cancelled: isWorker
        ? totals.cancelledAsWorker
        : totals.cancelledAsEmployer,
      stars,
    };
  };

  return {
    worker: side("worker"),
    employer: side("employer"),
    reviews: page.items,
    /** Where the next page of reviews starts, if there is one */
    moreReviews: page.nextCursor,
  };
}

export type Reputation = Awaited<ReturnType<typeof getReputation>>;
