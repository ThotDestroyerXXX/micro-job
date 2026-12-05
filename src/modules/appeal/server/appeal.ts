/** Appealing a suspension, which has to work without being able to sign in. */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import db from "@/db";
import { appeal, user } from "@/db/schema";
import { withinLimit } from "@/db/usage-limit";
import { activeAdminIds } from "@/modules/admin/server/admins";
import { notify } from "@/modules/notification/server/notify";

const ATTEMPTS_PER_HOUR = 20;
const HOUR = 60 * 60 * 1000;

type Executor = Pick<typeof db, "insert" | "update">;

const hashOf = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const notFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "This link is not valid." });

/** Starts the one appeal a suspension allows, and returns its secret link. */
export async function createAppeal(
  executor: Executor,
  userId: string,
  reason: string
) {
  const token = randomBytes(32).toString("base64url");
  await executor.insert(appeal).values({
    id: randomUUID(),
    userId,
    reason,
    tokenHash: hashOf(token),
  });
  return token;
}

/** A lifted suspension leaves nothing to decide. */
export async function closeAppeals(
  executor: Executor,
  userId: string,
  adminId: string
) {
  await executor
    .update(appeal)
    .set({ outcome: "lifted", decidedAt: new Date(), decidedBy: adminId })
    .where(and(eq(appeal.userId, userId), isNull(appeal.decidedAt)));
}

async function findByToken(token: string) {
  const [found] = await db
    .select({
      id: appeal.id,
      userId: appeal.userId,
      reason: appeal.reason,
      submittedAt: appeal.submittedAt,
      outcome: appeal.outcome,
      banned: user.banned,
      name: user.name,
    })
    .from(appeal)
    .innerJoin(user, eq(user.id, appeal.userId))
    .where(eq(appeal.tokenHash, hashOf(token)));
  if (!found) throw notFound();
  return found;
}

/** What the holder of the link may know. */
export async function getAppeal(token: string) {
  const found = await findByToken(token);
  const state = !found.banned
    ? ("lifted" as const)
    : (found.outcome ??
      (found.submittedAt ? ("waiting" as const) : ("open" as const)));
  return { state, reason: found.reason };
}

export async function submitAppeal(
  token: string,
  message: string,
  address: string | null | undefined
) {
  const allowed = await withinLimit(`appeal:${address ?? "local"}`, {
    max: ATTEMPTS_PER_HOUR,
    windowMs: HOUR,
  });
  if (!allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many attempts. Please try again later.",
    });
  }
  const found = await findByToken(token);

  // Only one of two simultaneous submissions gets the row back
  const [sent] = await db
    .update(appeal)
    .set({ message, submittedAt: new Date() })
    .where(
      and(
        eq(appeal.id, found.id),
        isNull(appeal.submittedAt),
        isNull(appeal.decidedAt),
        sql`exists (select 1 from "user" u where u.id = "appeal"."user_id" and u.banned)`
      )
    )
    .returning({ id: appeal.id });
  if (!sent) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "This appeal can no longer be sent.",
    });
  }

  await notify(
    (await activeAdminIds()).map((adminId) => ({
      userId: adminId,
      type: "appeal_filed" as const,
      title: "A suspension was appealed",
      actor: { id: found.userId, name: found.name },
      body: `${found.name} asks for their suspension to be lifted.`,
      link: `/admin?tab=appeals&appeal=${sent.id}`,
    }))
  );
}
