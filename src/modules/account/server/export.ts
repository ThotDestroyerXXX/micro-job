/**
 * Everything the site holds about one person, for them to keep. Other people
 * appear by name only: never their address, email, phone number, or a review
 * that cannot be read yet.
 */
import { asc, desc, eq, inArray, or } from "drizzle-orm";
import db from "@/db";
import {
  job,
  job_application,
  job_favorite,
  job_image,
  message,
  notification,
  report,
  user,
  user_availability,
} from "@/db/schema";
import { listEarnings } from "@/modules/application/server/queries";
import { settleCompletions } from "@/modules/application/server/settle";
import { describeEngagement } from "@/modules/application/utils/engagement";
import { listBlocked } from "@/modules/block/server/block";
import { getPreferences } from "@/modules/notification/server/preferences";

async function profileOf(userId: string) {
  const [found] = await db
    .select({
      name: user.name,
      username: user.displayUsername,
      email: user.email,
      emailVerified: user.emailVerified,
      phoneNumber: user.phoneNumber,
      bio: user.bio,
      location: user.location,
      latitude: user.latitude,
      longitude: user.longitude,
      photo: user.image,
      skills: user.skills,
      isAcceptingJobs: user.isAcceptingJobs,
      joinedAt: user.createdAt,
      termsVersion: user.termsVersion,
      termsAcceptedAt: user.termsAcceptedAt,
    })
    .from(user)
    .where(eq(user.id, userId));
  return found;
}

async function ownJobs(userId: string) {
  const jobs = await db
    .select()
    .from(job)
    .where(eq(job.userId, userId))
    .orderBy(desc(job.createdAt));
  const photos = jobs.length
    ? await db
        .select({ jobId: job_image.jobId, url: job_image.url })
        .from(job_image)
        .where(
          inArray(
            job_image.jobId,
            jobs.map((found) => found.id)
          )
        )
        .orderBy(asc(job_image.position))
    : [];
  return jobs.map((found) => ({
    ...found,
    // The same on every job: their own
    userId: undefined,
    photos: photos
      .filter((photo) => photo.jobId === found.id)
      .map((photo) => photo.url),
  }));
}

/** Applications on either side, each as this person may see it. */
async function applications(userId: string) {
  const rows = await db
    .select({
      record: job_application,
      jobTitle: job.title,
      area: job.area,
      startDate: job.start_date,
      endDate: job.end_date,
      ownerId: job.userId,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(or(eq(job_application.userId, userId), eq(job.userId, userId)))
    .orderBy(desc(job_application.applied_at));

  return rows.map((row) => {
    const asWorker = row.record.userId === userId;
    const engagement = describeEngagement(
      row.record,
      row.startDate,
      row.endDate,
      asWorker ? "worker" : "employer"
    );
    return {
      applicationId: row.record.id,
      role: asWorker ? ("worker" as const) : ("employer" as const),
      otherId: asWorker ? row.ownerId : row.record.userId,
      job: { id: row.record.jobId, title: row.jobTitle, area: row.area },
      status: row.record.status,
      appliedAt: row.record.applied_at,
      coverLetter: row.record.application_reason,
      acceptedAt: row.record.accepted_at,
      cancellation: engagement.cancellation,
      completion: engagement.completion,
      reviewByMe: engagement.reviews?.mine ?? null,
      reviewAboutMe: engagement.reviews?.theirs ?? null,
    };
  });
}

async function namesOf(ids: string[]) {
  if (ids.length === 0) return new Map<string, string>();
  const rows = await db
    .select({ id: user.id, name: user.name })
    .from(user)
    .where(inArray(user.id, ids));
  return new Map(rows.map((row) => [row.id, row.name]));
}

async function messagesIn(applicationIds: string[]) {
  if (applicationIds.length === 0) return [];
  return db
    .select({
      id: message.id,
      applicationId: message.applicationId,
      senderId: message.senderId,
      body: message.body,
      photo: message.photoPublicId,
      deletedAt: message.deletedAt,
      sentAt: message.createdAt,
    })
    .from(message)
    .where(inArray(message.applicationId, applicationIds))
    .orderBy(asc(message.createdAt));
}

/** Opens only for someone signed in as one of the two sides. */
const photoAddress = (messageId: string) =>
  `${process.env.BETTER_AUTH_URL?.replace(/\/$/, "") ?? ""}/api/chat-photo/${messageId}`;

export async function exportAccount(userId: string) {
  await settleCompletions({ userId });

  const [profile, availability, jobs, applied, earnings, saved, bell, reports] =
    await Promise.all([
      profileOf(userId),
      db
        .select({
          day: user_availability.day_of_week,
          busy: user_availability.isBusy,
        })
        .from(user_availability)
        .where(eq(user_availability.userId, userId)),
      ownJobs(userId),
      applications(userId),
      listEarnings(userId),
      db
        .select({
          jobId: job.id,
          title: job.title,
          savedAt: job_favorite.createdAt,
        })
        .from(job_favorite)
        .innerJoin(job, eq(job.id, job_favorite.jobId))
        .where(eq(job_favorite.userId, userId)),
      db
        .select({
          title: notification.title,
          body: notification.body,
          createdAt: notification.createdAt,
          readAt: notification.readAt,
        })
        .from(notification)
        .where(eq(notification.userId, userId))
        .orderBy(desc(notification.createdAt)),
      db
        .select({
          about: report.targetType,
          reason: report.reason,
          details: report.details,
          status: report.status,
          createdAt: report.createdAt,
        })
        .from(report)
        .where(eq(report.reporterId, userId))
        .orderBy(desc(report.createdAt)),
    ]);

  const names = await namesOf([
    ...new Set(applied.map((item) => item.otherId)),
  ]);
  const messages = await messagesIn(applied.map((item) => item.applicationId));
  const conversations = applied.flatMap((item) => {
    const other = names.get(item.otherId) ?? "A member";
    const lines = messages
      .filter((line) => line.applicationId === item.applicationId)
      .map((line) => ({
        from: line.senderId === userId ? "me" : other,
        sentAt: line.sentAt,
        // What was deleted is not handed out again, one's own included
        ...(line.deletedAt
          ? { deleted: true }
          : {
              text: line.body,
              ...(line.photo && { photo: photoAddress(line.id) }),
            }),
      }));
    return lines.length
      ? [{ job: item.job.title, with: other, messages: lines }]
      : [];
  });

  return {
    exportedAt: new Date(),
    profile,
    availability,
    jobs,
    applications: applied.map(({ otherId, ...item }) => ({
      ...item,
      with: names.get(otherId) ?? "A member",
    })),
    earnings: earnings.items,
    blockedMembers: (await listBlocked(userId)).map((person) => person.name),
    emailSettings: await getPreferences(userId),
    savedJobs: saved,
    notifications: bell,
    reportsFiled: reports,
    conversations,
  };
}
