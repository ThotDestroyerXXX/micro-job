import { sql } from "drizzle-orm";
import { job, job_image, user } from "./schema";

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
  rating: user.rating,
  createdAt: user.createdAt,
  isVerified:
    sql<boolean>`(${user.emailVerified} and coalesce(${user.phoneNumberVerified}, false))`.as(
      "is_verified"
    ),
};

/** What a job owner sees about someone who applied to their job. */
export const applicantColumns = { ...publicUserColumns, skills: user.skills };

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

export type PublicUser = Pick<
  UserRow,
  "id" | "name" | "image" | "bio" | "location" | "rating" | "createdAt"
> & { isVerified: boolean };

export type Applicant = PublicUser & Pick<UserRow, "skills">;

export type PublicJob = Omit<
  typeof job.$inferSelect,
  "address" | "latitude" | "longitude" | "image" | "deleted_at"
> & {
  approxLatitude: number | null;
  approxLongitude: number | null;
  coverUrl: string | null;
};
