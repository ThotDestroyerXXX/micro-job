import { sql } from "drizzle-orm";
import { REVIEW_DAYS } from "@/modules/application/utils/engagement";
import { job, job_application, job_image, user } from "./schema";

const reviewWindowClosed = sql.raw(
  `(now() at time zone 'utc') - interval '${REVIEW_DAYS} days'`
);

/**
 * Reviews are blind: readable once both sides have written, or once nobody can
 * write any more. For queries that select from job_application.
 */
export const reviewsAreReadable = sql`(
  (${job_application.employer_rating} is not null
    and ${job_application.worker_rating} is not null)
  or ${job_application.completed_at} <= ${reviewWindowClosed}
)`;

// The same rule inside the sub-queries below, which call the table "a"
const readable = sql`(
  (a.employer_rating is not null and a.worker_rating is not null)
  or a.completed_at <= ${reviewWindowClosed}
)`;

// A user's applications as a worker, or the applications to their jobs
const asWorker = sql.raw(`job_application a where a.user_id = "user"."id"`);
const asEmployer = sql.raw(
  `job_application a join job j on j.id = a.job_id where j.user_id = "user"."id"`
);

// A review a moderator removed counts for nothing
const standing = (column: "employer_rating" | "worker_rating") =>
  sql.raw(`a.${column.replace("rating", "review_removed_at")} is null`);

/** The average of the readable reviews, or null while there are none. */
const average = (
  column: "employer_rating" | "worker_rating",
  from: typeof asWorker
) =>
  sql<number | null>`(
    select round(avg(a.${sql.raw(column)}), 1)::float8 from ${from}
     and a.status = 'completed' and ${readable} and ${standing(column)}
  )`;

const tally = (what: ReturnType<typeof sql>, from: typeof asWorker) =>
  sql<number>`(select count(${what})::int from ${from})`;

// Workers are rated by employers, and employers by workers
const workerRating = average("employer_rating", asWorker);
const employerRating = average("worker_rating", asEmployer);

const completed = sql`case when a.status = 'completed' then 1 end`;
const cancelledBy = (party: "worker" | "employer") =>
  sql`case when a.status = 'cancelled' and a.cancelled_by = ${sql.raw(`'${party}'`)} then 1 end`;
const readableReview = (column: "employer_rating" | "worker_rating") =>
  sql`case when a.status = 'completed' and ${readable} and ${standing(column)} then a.${sql.raw(column)} end`;

const completedAsWorker = tally(completed, asWorker);
const cancelledAsWorker = tally(cancelledBy("worker"), asWorker);
const completedAsEmployer = tally(completed, asEmployer);
const cancelledAsEmployer = tally(cancelledBy("employer"), asEmployer);

/** A user's record, for their own pages. */
export const reputationColumns = {
  rating: workerRating.as("worker_average"),
  employerRating: employerRating.as("employer_average"),
  completedAsWorker: completedAsWorker.as("completed_as_worker"),
  cancelledAsWorker: cancelledAsWorker.as("cancelled_as_worker"),
  completedAsEmployer: completedAsEmployer.as("completed_as_employer"),
  cancelledAsEmployer: cancelledAsEmployer.as("cancelled_as_employer"),
};

/**
 * The only columns of *another* user that may be sent to a browser.
 * Never add email, phone number, role or ban fields here.
 */
export const publicUserColumns = {
  id: user.id,
  name: user.name,
  image: user.image,
  bio: user.bio,
  location: user.location,
  /** As a worker */
  rating: reputationColumns.rating,
  employerRating: reputationColumns.employerRating,
  createdAt: user.createdAt,
  isVerified:
    sql<boolean>`(${user.emailVerified} and coalesce(${user.phoneNumberVerified}, false))`.as(
      "is_verified"
    ),
};

/** What a job owner sees about someone who applied to their job. */
export const applicantColumns = {
  ...publicUserColumns,
  skills: user.skills,
  reviewCount: tally(readableReview("employer_rating"), asWorker).as(
    "worker_reviews"
  ),
  completedCount: reputationColumns.completedAsWorker,
  cancelledCount: reputationColumns.cancelledAsWorker,
};

/** What everyone sees about the person who posted a job. */
export const employerRecordColumns = {
  reviewCount: tally(readableReview("worker_rating"), asEmployer).as(
    "employer_reviews"
  ),
  completedCount: reputationColumns.completedAsEmployer,
  cancelledCount: reputationColumns.cancelledAsEmployer,
};

/**
 * The columns of an application that both sides may receive as they are. The
 * rest, reviews above all, is only sent as one side may see it.
 */
export const sharedApplicationColumns = {
  id: job_application.id,
  jobId: job_application.jobId,
  userId: job_application.userId,
  status: job_application.status,
  applied_at: job_application.applied_at,
  application_reason: job_application.application_reason,
  accepted_at: job_application.accepted_at,
  completion_requested_at: job_application.completion_requested_at,
  completed_at: job_application.completed_at,
  cancelled_at: job_application.cancelled_at,
  created_at: job_application.created_at,
};

/**
 * The columns of a job that anyone may receive. The exact address and
 * coordinates are deliberately missing: the public gets the area and a position
 * rounded to about a kilometre. Listed one by one, so that a new column is
 * private until someone adds it here.
 */
export const publicJobColumns = {
  id: job.id,
  userId: job.userId,
  title: job.title,
  category: job.category,
  job_type: job.job_type,
  short_description: job.short_description,
  description: job.description,
  location_type: job.location_type,
  area: job.area,
  start_date: job.start_date,
  end_date: job.end_date,
  schedule: job.schedule,
  required_skills: job.required_skills,
  experience_level: job.experience_level,
  requirements: job.requirements,
  pay_amount: job.pay_amount,
  pay_type: job.pay_type,
  preferred_payment_method: job.preferred_payment_method,
  workers_needed: job.workers_needed,
  is_visible: job.is_visible,
  expires_at: job.expires_at,
  is_active: job.is_active,
  /** Set while a moderator keeps the job from the public */
  hidden_at: job.hidden_at,
  // "job"."id" is spelled out: inside a subquery drizzle may drop the table name
  coverUrl: sql<string | null>`(
    select ${job_image.url} from ${job_image}
     where ${job_image.jobId} = "job"."id"
     order by ${job_image.position} limit 1
  )`.as("cover_url"),
  createdAt: job.createdAt,
  updatedAt: job.updatedAt,
  approxLatitude: sql<number | null>`round(${job.latitude}, 2)`
    .mapWith(Number)
    .as("approx_latitude"),
  approxLongitude: sql<number | null>`round(${job.longitude}, 2)`
    .mapWith(Number)
    .as("approx_longitude"),
};

type UserRow = typeof user.$inferSelect;
type ApplicationRow = typeof job_application.$inferSelect;

export type SharedApplication = Pick<
  ApplicationRow,
  keyof typeof sharedApplicationColumns
>;

export type PublicUser = Pick<
  UserRow,
  "id" | "name" | "image" | "bio" | "location" | "createdAt"
> & {
  rating: number | null;
  employerRating: number | null;
  isVerified: boolean;
};

/** How much someone has done in one of the two roles. */
export interface RoleRecord {
  reviewCount: number;
  completedCount: number;
  cancelledCount: number;
}

export type Applicant = PublicUser & Pick<UserRow, "skills"> & RoleRecord;

export type PublicJob = Omit<
  typeof job.$inferSelect,
  | "address"
  | "latitude"
  | "longitude"
  | "image"
  | "deleted_at"
  | "hidden_reason"
> & {
  approxLatitude: number | null;
  approxLongitude: number | null;
  coverUrl: string | null;
};
