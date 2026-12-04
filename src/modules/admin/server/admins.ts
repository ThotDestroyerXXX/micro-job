import { and, eq, ne, sql } from "drizzle-orm";
import db from "@/db";
import { user } from "@/db/schema";

/** The moderators who should hear about something new. */
export async function activeAdminIds(except?: string) {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(
      and(
        eq(user.role, "admin"),
        sql`${user.banned} is not true`,
        except ? ne(user.id, except) : undefined
      )
    );
  return rows.map((row) => row.id);
}
