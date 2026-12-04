import {
  and,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNotNull,
  lt,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import db from "@/db";
import type { ReportStatus } from "@/db/enums";
import { admin_action, job, message, report, user } from "@/db/schema";
import { isNotDeleted } from "@/modules/job/server/access";

/** How much of a conversation a moderator sees around a reported message. */
const CONTEXT = 10;

const messageColumns = {
  id: message.id,
  author: user.name,
  body: message.body,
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

export async function listReports(status: ReportStatus) {
  const reporter = alias(user, "reporter");
  const reported = alias(user, "reported");
  const rows = await db
    .select({
      report,
      reporter: reporter.name,
      reportedName: reported.name,
      reportedBanned: reported.banned,
      reportedRole: reported.role,
    })
    .from(report)
    .innerJoin(reporter, eq(reporter.id, report.reporterId))
    .innerJoin(reported, eq(reported.id, report.reportedUserId))
    .where(eq(report.status, status))
    .orderBy(desc(report.createdAt))
    .limit(50);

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

  return Promise.all(
    rows.map(async ({ report: item, ...row }) => ({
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
      },
      job: item.targetType === "job" ? (jobs.get(item.targetId) ?? null) : null,
      messages:
        item.targetType === "message"
          ? await messageContext(item.targetId, item.status === "open")
          : [],
    }))
  );
}

/** Suspended accounts, hidden jobs and the log of what moderators did. */
export async function getModeration() {
  const [banned, hidden, actions] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, reason: user.banReason })
      .from(user)
      .where(eq(user.banned, true))
      .orderBy(asc(user.name)),
    db
      .select({
        id: job.id,
        title: job.title,
        reason: job.hidden_reason,
        hiddenAt: job.hidden_at,
      })
      .from(job)
      .where(and(isNotNull(job.hidden_at), isNotDeleted()))
      .orderBy(desc(job.hidden_at)),
    db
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
      .orderBy(desc(admin_action.createdAt))
      .limit(50),
  ]);
  return { banned, hidden, actions };
}
