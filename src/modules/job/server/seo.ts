/**
 * What search engines and link previews may be told about jobs: only what
 * anyone can see, and only while the job is publicly listed and open.
 */
import { and, desc, eq } from "drizzle-orm";
import db from "@/db";
import { job } from "@/db/schema";
import { areaLabel } from "@/lib/utils";
import { hasOpenPosition, isListed } from "./access";

// The most a single sitemap may hold is 50,000 addresses
const SITEMAP_JOBS = 5000;

const publiclyOpen = () => and(isListed(), hasOpenPosition);

export async function findListedJob(jobId: string) {
  const [found] = await db
    .select({
      title: job.title,
      summary: job.short_description,
      area: job.area,
      location_type: job.location_type,
      payAmount: job.pay_amount,
      payType: job.pay_type,
    })
    .from(job)
    .where(and(eq(job.id, jobId), publiclyOpen()));
  if (!found) return null;
  const pay = found.payAmount
    ? `$ ${found.payAmount}${found.payType === "Hourly" ? " per hour" : ""}`
    : null;
  return {
    title: found.title ?? "A job",
    summary: found.summary,
    area: areaLabel(found),
    pay,
  };
}

export function listedJobAddresses() {
  return db
    .select({ id: job.id, updatedAt: job.updatedAt })
    .from(job)
    .where(publiclyOpen())
    .orderBy(desc(job.createdAt))
    .limit(SITEMAP_JOBS);
}
