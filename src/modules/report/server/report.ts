import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, isNotNull, isNull, or } from "drizzle-orm";
import db from "@/db";
import { job, job_application, message, report, user } from "@/db/schema";
import { reviewsAreReadable } from "@/db/selects";
import { withinLimit } from "@/db/usage-limit";
import { activeAdminIds } from "@/modules/admin/server/admins";
import { notify } from "@/modules/notification/server/notify";
import { isDeletedAccount } from "@/modules/user/server/profile";
import { findViewableJob } from "@/modules/job/server/access";
import { parseReviewId, ReportInput } from "../config/report.config";
import { reportFiled } from "./events";

const REPORTS_PER_DAY = 10;
const DAY = 24 * 60 * 60 * 1000;

const notFound = () =>
  new TRPCError({ code: "NOT_FOUND", message: "Nothing to report there." });

/** Who wrote a review, if anyone can read it. */
async function reviewAuthor(targetId: string) {
  const review = parseReviewId(targetId);
  if (!review) return undefined;
  const byEmployer = review.author === "employer";
  const [found] = await db
    .select({ workerId: job_application.userId, ownerId: job.userId })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(
        eq(job_application.id, review.applicationId),
        eq(job_application.status, "completed"),
        reviewsAreReadable,
        isNotNull(
          byEmployer
            ? job_application.employer_rating
            : job_application.worker_rating
        ),
        isNull(
          byEmployer
            ? job_application.employer_review_removed_at
            : job_application.worker_review_removed_at
        )
      )
    );
  return found && (byEmployer ? found.ownerId : found.workerId);
}

/** Who is responsible for the reported thing, if the reporter can see it. */
async function responsibleFor(
  { targetType, targetId }: ReportInput,
  reporterId: string,
  role: string | null | undefined
) {
  if (targetType === "job") {
    return (await findViewableJob(targetId, reporterId, role))?.userId;
  }
  if (targetType === "user") {
    const [found] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, targetId));
    return found?.id;
  }
  if (targetType === "review") return reviewAuthor(targetId);
  // A message can only be reported by someone in that conversation
  const [found] = await db
    .select({ senderId: message.senderId })
    .from(message)
    .innerJoin(job_application, eq(job_application.id, message.applicationId))
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(
        eq(message.id, targetId),
        or(eq(job_application.userId, reporterId), eq(job.userId, reporterId))
      )
    );
  return found?.senderId;
}

export async function fileReport(
  input: ReportInput,
  reporterId: string,
  role?: string | null
) {
  const responsible = await responsibleFor(input, reporterId, role);
  if (!responsible || (await isDeletedAccount(responsible))) throw notFound();
  if (responsible === reporterId) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "You cannot report yourself.",
    });
  }

  const open = await db.$count(
    report,
    and(
      eq(report.reporterId, reporterId),
      eq(report.targetType, input.targetType),
      eq(report.targetId, input.targetId),
      eq(report.status, "open")
    )
  );
  if (open > 0) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "You have already reported this. A moderator will look at it.",
    });
  }
  const allowed = await withinLimit(`report:${reporterId}`, {
    max: REPORTS_PER_DAY,
    windowMs: DAY,
  });
  if (!allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "You have sent many reports today. Please try again tomorrow.",
    });
  }

  const id = randomUUID();
  await db.insert(report).values({
    ...input,
    id,
    reporterId,
    reportedUserId: responsible,
  });
  await notify(
    (await activeAdminIds(reporterId)).map((adminId) =>
      reportFiled(adminId, id, input.targetType, input.reason)
    )
  );
}
