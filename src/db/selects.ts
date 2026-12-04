import { sql } from "drizzle-orm";
import { user } from "./schema";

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

type UserRow = typeof user.$inferSelect;

export type PublicUser = Pick<
  UserRow,
  "id" | "name" | "image" | "bio" | "location" | "rating" | "createdAt"
> & { isVerified: boolean };

export type Applicant = PublicUser & Pick<UserRow, "skills">;
