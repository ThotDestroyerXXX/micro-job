import { and, count } from "drizzle-orm";
import db from "@/db";
import { JOB_CATEGORIES } from "@/db/enums";
import { job } from "@/db/schema";
import { hasOpenPosition, isListed } from "./access";

/** Every category, with the number of jobs a search in it would find. */
export async function countOpenByCategory() {
  const rows = await db
    .select({ category: job.category, open: count() })
    .from(job)
    .where(and(isListed(), hasOpenPosition))
    .groupBy(job.category);
  const found = new Map(rows.map((row) => [row.category, row.open]));
  return JOB_CATEGORIES.map((category) => ({
    category,
    open: found.get(category) ?? 0,
  }));
}
