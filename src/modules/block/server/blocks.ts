/**
 * Who keeps whom away. Reading only, so that anything may ask without pulling in
 * the actions.
 */
import { and, eq, or, sql, type SQLWrapper } from "drizzle-orm";
import db from "@/db";
import { block } from "@/db/schema";

type Executor = Pick<typeof db, "select">;

const between = (one: string, other: string) =>
  or(
    and(eq(block.blockerId, one), eq(block.blockedId, other)),
    and(eq(block.blockerId, other), eq(block.blockedId, one))
  );

/** True if either of the two has blocked the other. */
export async function blockedBetween(
  one: string,
  other: string,
  executor: Executor = db
) {
  const [found] = await executor
    .select({ one: sql`1` })
    .from(block)
    .where(between(one, other))
    .limit(1);
  return !!found;
}

/** Everyone this person blocked, or was blocked by. */
export async function blockedWith(userId: string) {
  const rows = await db
    .select({ blocker: block.blockerId, blocked: block.blockedId })
    .from(block)
    .where(or(eq(block.blockerId, userId), eq(block.blockedId, userId)));
  return new Set(
    rows.map((row) => (row.blocker === userId ? row.blocked : row.blocker))
  );
}

export async function hasBlocked(blockerId: string, blockedId: string) {
  const [found] = await db
    .select({ one: sql`1` })
    .from(block)
    .where(and(eq(block.blockerId, blockerId), eq(block.blockedId, blockedId)));
  return !!found;
}

/** SQL: the two user ids in these columns or values have nothing between them. */
export const notBlocked = (
  one: SQLWrapper | string,
  other: SQLWrapper | string
) =>
  sql`not exists (
    select 1 from "block" b
     where (b.blocker_id = ${one} and b.blocked_id = ${other})
        or (b.blocker_id = ${other} and b.blocked_id = ${one})
  )`;
