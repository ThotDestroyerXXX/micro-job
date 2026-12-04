/** Reminders the daily job sends, each of them once. */
import {
  and,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm";
import db from "@/db";
import type { Party } from "@/db/enums";
import { job, job_application, sent_reminder } from "@/db/schema";
import { currentDay } from "@/lib/dates";
import { formatDateShort } from "@/lib/utils";
import { isNotDeleted } from "@/modules/job/server/access";
import { FILLED_STATUSES } from "@/modules/job/utils/application-rules";
import {
  NotificationEvent,
  notify,
} from "@/modules/notification/server/notify";
import { reviewsCloseAt } from "../utils/engagement";
import {
  BACKLOG_DAYS,
  REMINDERS_PER_RUN,
  reminderWindows,
} from "../utils/reminders";

const DAY = 24 * 60 * 60 * 1000;

/** Recorded under `key`, so that the same thing is never sent twice. */
interface Reminder {
  key: string;
  events: NotificationEvent[];
}

const about = (
  userId: string,
  role: Party,
  jobId: string,
  title: string,
  body: string
): NotificationEvent => ({
  userId,
  type: "reminder",
  title,
  body,
  link:
    role === "worker" ? "/applications" : `/job/manage-applications/${jobId}`,
});

const work = {
  id: job_application.id,
  workerId: job_application.userId,
  jobId: job.id,
  ownerId: job.userId,
  title: job.title,
};

const acceptedWork = () =>
  db
    .select({
      ...work,
      startDate: job.start_date,
      lastDay: sql<string>`coalesce(${job.end_date}, ${job.start_date})`,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId));

async function startingTomorrow(date: string): Promise<Reminder[]> {
  const rows = await acceptedWork().where(
    and(
      eq(job_application.status, "accepted"),
      eq(job.start_date, date),
      isNotDeleted()
    )
  );
  return rows.map((row) => {
    const subject = `Work starts tomorrow: ${row.title ?? "a job"}`;
    return {
      key: `start:${row.id}:${row.startDate}`,
      events: [
        about(
          row.workerId,
          "worker",
          row.jobId,
          subject,
          "You are expected tomorrow. Check the time and place."
        ),
        about(
          row.ownerId,
          "employer",
          row.jobId,
          subject,
          "Your worker is expected tomorrow."
        ),
      ],
    };
  });
}

async function endedNotDone(from: string, before: string) {
  const lastDay = sql`coalesce(${job.end_date}, ${job.start_date})`;
  const rows = await acceptedWork().where(
    and(
      eq(job_application.status, "accepted"),
      isNull(job_application.completion_requested_at),
      sql`${lastDay} >= ${from}`,
      sql`${lastDay} < ${before}`,
      isNotDeleted()
    )
  );
  return rows.map((row): Reminder => {
    const subject = `Is the work done? ${row.title ?? "A job"}`;
    const body =
      "Its last day has passed. Mark it as done so it can be completed, or cancel it.";
    return {
      key: `ended:${row.id}:${row.lastDay}`,
      events: [
        about(row.workerId, "worker", row.jobId, subject, body),
        about(row.ownerId, "employer", row.jobId, subject, body),
      ],
    };
  });
}

async function reviewsClosing(after: Date, before: Date) {
  const rows = await db
    .select({
      ...work,
      completedAt: job_application.completed_at,
      employerWrote: job_application.employer_rating,
      workerWrote: job_application.worker_rating,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(
      and(
        eq(job_application.status, "completed"),
        gt(job_application.completed_at, after),
        lte(job_application.completed_at, before),
        or(
          isNull(job_application.employer_rating),
          isNull(job_application.worker_rating)
        )
      )
    );
  return rows.flatMap((row): Reminder[] => {
    const remind = (userId: string, role: Party): Reminder => ({
      key: `review:${row.id}:${role}`,
      events: [
        about(
          userId,
          role,
          row.jobId,
          `Reviewing closes soon: ${row.title ?? "a job"}`,
          `You can write your review until ${formatDateShort(reviewsCloseAt(row.completedAt!))}.`
        ),
      ],
    });
    return [
      ...(row.workerWrote === null ? [remind(row.workerId, "worker")] : []),
      ...(row.employerWrote === null ? [remind(row.ownerId, "employer")] : []),
    ];
  });
}

async function deadlinesPassed(now: Date) {
  // A deadline day is open until it has ended everywhere
  const today = currentDay(now);
  const since = currentDay(new Date(now.getTime() - BACKLOG_DAYS * DAY));
  const accepted = db
    .select({ one: sql`1` })
    .from(job_application)
    .where(
      and(
        eq(job_application.jobId, job.id),
        inArray(job_application.status, [...FILLED_STATUSES])
      )
    );
  const rows = await db
    .select({
      id: job.id,
      title: job.title,
      ownerId: job.userId,
      expiresAt: job.expires_at,
    })
    .from(job)
    .where(
      and(
        isNotDeleted(),
        isNull(job.hidden_at),
        eq(job.is_active, true),
        gte(job.expires_at, since),
        lt(job.expires_at, today),
        sql`not exists ${accepted}`
      )
    );
  return rows.map((row): Reminder => ({
    key: `deadline:${row.id}:${row.expiresAt}`,
    events: [
      about(
        row.ownerId,
        "employer",
        row.id,
        `No one accepted yet: ${row.title ?? "a job"}`,
        "The application deadline has passed. Edit the job to set a new one, or close it."
      ),
    ],
  }));
}

/** Marks as sent those not sent before, and returns only them. */
async function claim(reminders: Reminder[]) {
  if (reminders.length === 0) return [];
  const sent = await db
    .select({ key: sent_reminder.key })
    .from(sent_reminder)
    .where(
      inArray(
        sent_reminder.key,
        reminders.map((item) => item.key)
      )
    );
  const known = new Set(sent.map((row) => row.key));
  // The most urgent come first; whatever is left over waits for the next run
  const next = reminders
    .filter((item) => !known.has(item.key))
    .slice(0, REMINDERS_PER_RUN);
  if (next.length === 0) return [];
  // Of two runs at once, only one gets each key back
  const mine = await db
    .insert(sent_reminder)
    .values(next.map((item) => ({ key: item.key })))
    .onConflictDoNothing()
    .returning({ key: sent_reminder.key });
  const won = new Set(mine.map((row) => row.key));
  return next.filter((item) => won.has(item.key));
}

/** Everything due at this moment, most urgent first. */
export async function dueReminders(now = new Date()) {
  const windows = reminderWindows(now);
  const found = await Promise.all([
    startingTomorrow(windows.tomorrow),
    reviewsClosing(
      windows.reviews.completedAfter,
      windows.reviews.completedBefore
    ),
    endedNotDone(windows.ended.from, windows.ended.before),
    deadlinesPassed(now),
  ]);
  return found.flat();
}

export async function sendReminders(now = new Date()) {
  const sending = await claim(await dueReminders(now));
  await notify(sending.flatMap((item) => item.events));
  return sending.length;
}
