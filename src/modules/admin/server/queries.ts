import {
  and,
  asc,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import db from "@/db";
import type { Party, ReportStatus } from "@/db/enums";
import { escapeLike } from "@/db/like";
import {
  admin_action,
  appeal,
  job,
  job_application,
  message,
  report,
  user,
} from "@/db/schema";
import { currentDay } from "@/lib/dates";
import { PAGE_SIZE, toPage } from "@/lib/paging";
import { parseReviewId } from "@/modules/report/config/report.config";
import { isNotDeleted } from "@/modules/job/server/access";

/** How much of a conversation a moderator sees around a reported message. */
const CONTEXT = 10;

// Moderators see deleted messages and earlier wording: deleting or editing
// must not be a way to hide what was said
const messageColumns = {
  id: message.id,
  author: user.name,
  body: message.body,
  deletedAt: message.deletedAt,
  revisions: message.revisions,
  hasPhoto: sql<boolean>`${message.photoPublicId} is not null`,
  sentAt: message.createdAt,
};

const messagesWhere = () =>
  db
    .select(messageColumns)
    .from(message)
    .innerJoin(user, eq(user.id, message.senderId));

/**
 * The reported message with a little around it while the report is open, and
 * alone afterwards. No other part of any conversation can be reached.
 */
async function messageContext(messageId: string, withSurroundings: boolean) {
  const [reported] = await db
    .select()
    .from(message)
    .where(eq(message.id, messageId));
  if (!reported) return [];
  const same = eq(message.applicationId, reported.applicationId);
  // Compared inside the database, which keeps more precision than a JS date
  const moment = sql`(select created_at from message where id = ${messageId})`;
  const [before, itself, after] = await Promise.all([
    withSurroundings
      ? messagesWhere()
          .where(and(same, lt(message.createdAt, moment)))
          .orderBy(desc(message.createdAt))
          .limit(CONTEXT)
      : [],
    messagesWhere().where(eq(message.id, messageId)),
    withSurroundings
      ? messagesWhere()
          .where(and(same, gt(message.createdAt, moment)))
          .orderBy(asc(message.createdAt))
          .limit(CONTEXT)
      : [],
  ]);
  return [...before.reverse(), ...itself, ...after].map((item) => ({
    ...item,
    reported: item.id === messageId,
  }));
}

/** The reported reviews as they stand, by report target. */
async function reportedReviews(targetIds: string[]) {
  const wanted = targetIds.flatMap((targetId) => {
    const parsed = parseReviewId(targetId);
    return parsed ? [{ targetId, ...parsed }] : [];
  });
  if (wanted.length === 0) return new Map<string, ReportedReview>();
  const rows = await db
    .select({ record: job_application, jobTitle: job.title })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      inArray(
        job_application.id,
        wanted.map((item) => item.applicationId)
      )
    );
  const byId = new Map(rows.map((row) => [row.record.id, row]));

  return new Map(
    wanted.flatMap(({ targetId, applicationId, author }) => {
      const found = byId.get(applicationId);
      if (!found) return [];
      const { record, jobTitle } = found;
      const byEmployer = author === "employer";
      const review: ReportedReview = {
        applicationId,
        author,
        jobTitle,
        rating: byEmployer ? record.employer_rating : record.worker_rating,
        text: byEmployer ? record.employer_review : record.worker_review,
        removed: !!(byEmployer
          ? record.employer_review_removed_at
          : record.worker_review_removed_at),
      };
      return [[targetId, review] as const];
    })
  );
}

interface ReportedReview {
  applicationId: string;
  author: Party;
  jobTitle: string | null;
  rating: number | null;
  text: string | null;
  removed: boolean;
}

/** Whether a report puts this message in front of the moderators. */
export async function isShownToModerators(messageId: string) {
  const reports = await db
    .select({ targetId: report.targetId, status: report.status })
    .from(report)
    .innerJoin(message, eq(message.id, report.targetId))
    .where(
      and(
        eq(report.targetType, "message"),
        sql`${message.applicationId} = (select application_id from message where id = ${messageId})`
      )
    );
  for (const item of reports) {
    const shown = await messageContext(item.targetId, item.status === "open");
    if (shown.some((entry) => entry.id === messageId)) return true;
  }
  return false;
}

export async function listReports({
  status,
  cursor,
}: {
  status: ReportStatus;
  cursor?: number | null;
}) {
  const offset = cursor ?? 0;
  const reporter = alias(user, "reporter");
  const reported = alias(user, "reported");
  const rows = await db
    .select({
      report,
      reporter: reporter.name,
      reportedName: reported.name,
      reportedBanned: reported.banned,
      reportedRole: reported.role,
      reportedDeletedAt: reported.deletedAt,
    })
    .from(report)
    .innerJoin(reporter, eq(reporter.id, report.reporterId))
    .innerJoin(reported, eq(reported.id, report.reportedUserId))
    .where(eq(report.status, status))
    .orderBy(desc(report.createdAt), asc(report.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  const page = toPage(rows, offset);

  const reviews = await reportedReviews(
    rows
      .filter((row) => row.report.targetType === "review")
      .map((row) => row.report.targetId)
  );
  const jobIds = rows
    .filter((row) => row.report.targetType === "job")
    .map((row) => row.report.targetId);
  const jobs = new Map(
    jobIds.length
      ? (
          await db
            .select({
              id: job.id,
              title: job.title,
              description: job.description,
              hiddenAt: job.hidden_at,
              deletedAt: job.deleted_at,
            })
            .from(job)
            .where(inArray(job.id, jobIds))
        ).map((found) => [found.id, found])
      : []
  );

  const items = await Promise.all(
    page.items.map(async ({ report: item, ...row }) => ({
      id: item.id,
      targetType: item.targetType,
      reason: item.reason,
      details: item.details,
      status: item.status,
      resolution: item.resolution,
      createdAt: item.createdAt,
      reporter: row.reporter,
      reported: {
        id: item.reportedUserId,
        name: row.reportedName,
        banned: !!row.reportedBanned,
        isAdmin: row.reportedRole === "admin",
        deleted: !!row.reportedDeletedAt,
      },
      job: item.targetType === "job" ? (jobs.get(item.targetId) ?? null) : null,
      review:
        item.targetType === "review"
          ? (reviews.get(item.targetId) ?? null)
          : null,
      messages:
        item.targetType === "message"
          ? await messageContext(item.targetId, item.status === "open")
          : [],
    }))
  );
  return { items, nextCursor: page.nextCursor };
}

/** What is waiting for a moderator. */
export async function getModeration() {
  const [openReports, openAppeals] = await Promise.all([
    db.$count(report, eq(report.status, "open")),
    db.$count(appeal, openAppeal),
  ]);
  return { openReports, openAppeals };
}

/** What moderators did, the latest first. */
export async function listLog({ cursor }: { cursor?: number | null }) {
  const offset = cursor ?? 0;
  const rows = await db
    .select({
      id: admin_action.id,
      action: admin_action.action,
      summary: admin_action.summary,
      note: admin_action.note,
      createdAt: admin_action.createdAt,
      admin: user.name,
    })
    .from(admin_action)
    .leftJoin(user, eq(user.id, admin_action.adminId))
    .orderBy(desc(admin_action.createdAt), asc(admin_action.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return toPage(rows, offset);
}

const openAppeal = and(isNotNull(appeal.submittedAt), isNull(appeal.decidedAt));

export async function listAppeals({
  status,
  cursor,
}: {
  status: "open" | "decided";
  cursor?: number | null;
}) {
  const offset = cursor ?? 0;
  const rows = await db
    .select({
      id: appeal.id,
      userId: appeal.userId,
      name: user.name,
      reason: appeal.reason,
      message: appeal.message,
      submittedAt: appeal.submittedAt,
      outcome: appeal.outcome,
    })
    .from(appeal)
    .innerJoin(user, eq(user.id, appeal.userId))
    .where(
      status === "open"
        ? openAppeal
        : and(isNotNull(appeal.submittedAt), isNotNull(appeal.decidedAt))
    )
    .orderBy(desc(appeal.submittedAt), asc(appeal.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return toPage(rows, offset);
}

const containing = (text: string) => `%${escapeLike(text)}%`;

/** Every account, the newest first. */
export async function listMembers({ q, filter, cursor }: ListInput) {
  const offset = cursor ?? 0;
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      username: sql<
        string | null
      >`coalesce(${user.displayUsername}, ${user.username})`,
      email: user.email,
      joinedAt: user.createdAt,
      banned: user.banned,
      reason: user.banReason,
      role: user.role,
      openReports: sql<number>`(
        select count(*) from ${report}
         where ${report.reportedUserId} = "user"."id" and ${report.status} = 'open'
      )`.mapWith(Number),
    })
    .from(user)
    .where(
      and(
        isNull(user.deletedAt),
        filter === "flagged" ? eq(user.banned, true) : undefined,
        q
          ? or(
              ilike(user.name, containing(q)),
              ilike(user.username, containing(q)),
              ilike(user.email, containing(q))
            )
          : undefined
      )
    )
    .orderBy(desc(user.createdAt), asc(user.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return toPage(
    rows.map(({ banned, role, ...row }) => ({
      ...row,
      banned: !!banned,
      isAdmin: role === "admin",
    })),
    offset
  );
}

/** Every job that has not been deleted, the newest first. */
export async function listJobs({ q, filter, cursor }: ListInput) {
  const offset = cursor ?? 0;
  const rows = await db
    .select({
      id: job.id,
      title: job.title,
      ownerId: job.userId,
      owner: user.name,
      createdAt: job.createdAt,
      hiddenAt: job.hidden_at,
      hiddenReason: job.hidden_reason,
      active: job.is_active,
      visible: job.is_visible,
      expiresAt: job.expires_at,
    })
    .from(job)
    .innerJoin(user, eq(user.id, job.userId))
    .where(
      and(
        isNotDeleted(),
        filter === "flagged" ? isNotNull(job.hidden_at) : undefined,
        q
          ? or(ilike(job.title, containing(q)), ilike(user.name, containing(q)))
          : undefined
      )
    )
    .orderBy(desc(job.createdAt), asc(job.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);
  return toPage(
    rows.map(({ active, visible, expiresAt, ...row }) => ({
      ...row,
      state: row.hiddenAt
        ? ("Hidden" as const)
        : active === false
          ? ("Closed" as const)
          : !expiresAt || expiresAt < currentDay()
            ? ("Expired" as const)
            : visible === false
              ? ("Private" as const)
              : ("Listed" as const),
    })),
    offset
  );
}

interface ListInput {
  q: string;
  /** Only suspended accounts, or only hidden jobs */
  filter: "all" | "flagged";
  cursor?: number | null;
}
