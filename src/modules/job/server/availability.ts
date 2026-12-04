import { eq, sql } from "drizzle-orm";
import db from "@/db";
import type { Day } from "@/db/enums";
import { job, user_availability } from "@/db/schema";

/** The weekdays a user has marked, free or busy. */
export function availabilityOf(userId: string) {
  return db
    .select({
      day_of_week: user_availability.day_of_week,
      isBusy: user_availability.isBusy,
    })
    .from(user_availability)
    .where(eq(user_availability.userId, userId));
}

/**
 * True when every day the job takes is one of these. The same rule as
 * `jobDays` in `utils/availability.ts`, for filtering and ordering in a query.
 */
export function fitsDays(free: Day[]) {
  if (free.length === 0) return sql<boolean>`false`;
  const list = sql.join(
    free.map((day) => sql`${day}`),
    sql`, `
  );

  return sql<boolean>`coalesce(case
    when ${job.job_type} = 'Recurring' then
      case when jsonb_typeof(${job.schedule}) = 'array' then
        jsonb_array_length(${job.schedule}) > 0 and not exists (
          select 1 from jsonb_array_elements(${job.schedule}) as slot
           where slot->>'day' not in (${list})
        )
      end
    when ${job.start_date} is not null then not exists (
      select 1 from generate_series(
        ${job.start_date}::timestamp,
        least(coalesce(${job.end_date}, ${job.start_date}), ${job.start_date} + 6)::timestamp,
        interval '1 day'
      ) as work(moment)
      where to_char(work.moment, 'FMDay') not in (${list})
    )
  end, false)`;
}
