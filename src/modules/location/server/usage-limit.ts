import { sql } from "drizzle-orm";
import db from "@/db";
import { apiUsage } from "@/db/schema";

/**
 * Counts one use of `key` and reports whether it is still within `max` for the
 * current window. Atomic, so concurrent requests cannot all slip through.
 */
export async function withinLimit(
  key: string,
  { max, windowMs }: { max: number; windowMs: number }
): Promise<boolean> {
  const now = Date.now();
  const expired = sql`${apiUsage.windowStart} <= ${now - windowMs}`;

  const [usage] = await db
    .insert(apiUsage)
    .values({ key, count: 1, windowStart: now })
    .onConflictDoUpdate({
      target: apiUsage.key,
      set: {
        count: sql`case when ${expired} then 1 else ${apiUsage.count} + 1 end`,
        windowStart: sql`case when ${expired} then ${now}::bigint else ${apiUsage.windowStart} end`,
      },
    })
    .returning({ count: apiUsage.count });

  return usage.count <= max;
}
