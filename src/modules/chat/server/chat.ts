import { randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import db from "@/db";
import { job, job_application, message, notification, user } from "@/db/schema";
import { withinLimit } from "@/db/usage-limit";
import { isShownToModerators } from "@/modules/admin/server/queries";
import { blockedBetween, hasBlocked } from "@/modules/block/server/blocks";
import { isNotDeleted } from "@/modules/job/server/access";
import type { PhotoRef } from "@/modules/photo/config/photo.config";
import { verifyUpload } from "@/modules/photo/server/cloudinary";
import { notify } from "@/modules/notification/server/notify";
import {
  canStillEdit,
  EDIT_MINUTES,
  MESSAGES_PER_PAGE,
} from "../config/chat.config";
import { chatState } from "../utils/chat-window";
import { contactsFor } from "./contacts";

const MESSAGES_PER_MINUTE = 30;

const threadLink = (applicationId: string) => `/messages/${applicationId}`;

/** Applications the user is one side of, on jobs that still exist. */
const mine = (userId: string) =>
  and(
    or(eq(job_application.userId, userId), eq(job.userId, userId)),
    isNotDeleted()
  );

/** A conversation, if the user is one of its two sides. */
async function findThread(applicationId: string, userId: string) {
  const [found] = await db
    .select({
      record: job_application,
      jobTitle: job.title,
      ownerId: job.userId,
    })
    .from(job_application)
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(and(eq(job_application.id, applicationId), mine(userId)));
  if (!found) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Conversation not found.",
    });
  }
  const isWorker = found.record.userId === userId;
  const otherId = isWorker ? found.ownerId : found.record.userId;
  const [other] = await db
    .select({
      id: user.id,
      name: user.name,
      image: user.image,
      banned: user.banned,
      deletedAt: user.deletedAt,
    })
    .from(user)
    .where(eq(user.id, otherId));

  return {
    ...found,
    role: isWorker ? ("worker" as const) : ("employer" as const),
    other: { id: other.id, name: other.name, image: other.image },
    state: chatState(found.record, {
      suspended: !!other.banned,
      deleted: !!other.deletedAt,
      blocked: await blockedBetween(userId, otherId),
    }),
  };
}

async function markRead(applicationId: string, userId: string, from: string) {
  const seen = await db
    .update(message)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(message.applicationId, applicationId),
        eq(message.senderId, from),
        isNull(message.readAt)
      )
    )
    .returning({ id: message.id });
  if (seen.length === 0) return;
  // The bell's entry for this conversation has done its job
  await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notification.userId, userId),
        eq(notification.type, "message_received"),
        eq(notification.link, threadLink(applicationId)),
        isNull(notification.readAt)
      )
    );
}

/**
 * A message's place in its conversation, compared inside the database, which
 * keeps more precision than a JS date. Messages of one instant go by their id.
 */
const placeOf = (messageId: string, applicationId: string) =>
  sql`(select created_at, id from message
         where id = ${messageId} and application_id = ${applicationId})`;

const place = sql`(${message.createdAt}, ${message.id})`;

/**
 * The latest messages, or everything from one message on, so that nothing falls
 * between what was loaded earlier and what arrives afterwards.
 */
function shownMessages(applicationId: string, since?: string) {
  const query = db
    .select()
    .from(message)
    .where(
      and(
        eq(message.applicationId, applicationId),
        since ? sql`${place} >= ${placeOf(since, applicationId)}` : undefined
      )
    )
    .orderBy(desc(message.createdAt), desc(message.id));
  return since ? query : query.limit(MESSAGES_PER_PAGE);
}

/** Where to start from to see one more page before this message, if any. */
async function earlierStart(applicationId: string, oldest: string) {
  const before = await db
    .select({ id: message.id })
    .from(message)
    .where(
      and(
        eq(message.applicationId, applicationId),
        sql`${place} < ${placeOf(oldest, applicationId)}`
      )
    )
    .orderBy(desc(message.createdAt), desc(message.id))
    .limit(MESSAGES_PER_PAGE);
  return before.at(-1)?.id ?? null;
}

/** The conversation as one side sees it. Opening it reads what is new. */
export async function getConversation(
  applicationId: string,
  userId: string,
  since?: string
) {
  const thread = await findThread(applicationId, userId);
  await markRead(applicationId, userId, thread.other.id);

  const [latest, contacts] = await Promise.all([
    shownMessages(applicationId, since),
    contactsFor(userId, [{ record: thread.record, otherId: thread.other.id }]),
  ]);
  const oldest = latest.at(-1);

  return {
    applicationId,
    job: { id: thread.record.jobId, title: thread.jobTitle },
    status: thread.record.status,
    role: thread.role,
    other: thread.other,
    state: thread.state,
    contact: contacts.get(applicationId) ?? null,
    /** Only ever true for the one who did the blocking */
    blockedByMe: await hasBlocked(userId, thread.other.id),
    /** Pass as `since` to see earlier messages. Null when all are shown */
    earlier: oldest ? await earlierStart(applicationId, oldest.id) : null,
    messages: latest.reverse().map((item) => {
      const gone = !!item.deletedAt;
      const mine = item.senderId === userId;
      const changeable = mine && !gone && thread.state.canWrite;
      return {
        id: item.id,
        mine,
        body: gone ? "" : item.body,
        photo: !gone && !!item.photoPublicId,
        deleted: gone,
        edited: !gone && !!item.editedAt,
        canEdit: changeable && canStillEdit(item.createdAt),
        canDelete: changeable,
        sentAt: item.createdAt,
        seen: !!item.readAt,
      };
    }),
  };
}

const conflict = (message: string) =>
  new TRPCError({ code: "CONFLICT", message });
const CLOSED = "This conversation is closed.";

/** The name and version of an upload this person really made. */
function checkedPhoto(userId: string, photo: PhotoRef) {
  if (!photo.version || !verifyUpload(userId, photo, "chat")) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "The photo could not be verified. Add it again.",
    });
  }
  return { photoPublicId: photo.publicId, photoVersion: photo.version };
}

export async function sendMessage(
  applicationId: string,
  userId: string,
  body: string,
  photo?: PhotoRef
) {
  const thread = await findThread(applicationId, userId);
  if (!thread.state.canWrite) throw conflict(CLOSED);
  const attached = photo && checkedPhoto(userId, photo);
  const allowed = await withinLimit(`message:${userId}`, {
    max: MESSAGES_PER_MINUTE,
    windowMs: 60_000,
  });
  if (!allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "You are sending messages very quickly. Wait a moment.",
    });
  }

  await db.insert(message).values({
    id: randomUUID(),
    applicationId,
    senderId: userId,
    body,
    ...attached,
  });

  // One entry per conversation until it is read, however much is written
  const waiting = await db.$count(
    notification,
    and(
      eq(notification.userId, thread.other.id),
      eq(notification.type, "message_received"),
      eq(notification.link, threadLink(applicationId)),
      isNull(notification.readAt)
    )
  );
  if (waiting > 0) return;
  const [sender] = await db
    .select({ name: user.name })
    .from(user)
    .where(eq(user.id, userId));
  await notify([
    {
      userId: thread.other.id,
      type: "message_received",
      title: `New message: ${thread.jobTitle ?? "a job"}`,
      actor: { id: userId, name: sender.name },
      body: `${sender.name} wrote to you.`,
      link: threadLink(applicationId),
    },
  ]);
}

/** One's own message, while the conversation still takes changes. */
async function findOwnMessage(messageId: string, userId: string) {
  const [found] = await db
    .select()
    .from(message)
    .where(and(eq(message.id, messageId), eq(message.senderId, userId)));
  if (!found) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Message not found." });
  }
  const thread = await findThread(found.applicationId, userId);
  if (!thread.state.canWrite) throw conflict(CLOSED);
  if (found.deletedAt) throw conflict("This message was deleted.");
  return found;
}

export async function editMessage(
  messageId: string,
  userId: string,
  body: string
) {
  const found = await findOwnMessage(messageId, userId);
  if (!canStillEdit(found.createdAt)) {
    throw conflict(`Messages can be edited for ${EDIT_MINUTES} minutes.`);
  }
  if (found.body === body) return;
  const now = new Date();
  await db
    .update(message)
    .set({
      body,
      editedAt: now,
      revisions: [
        ...(found.revisions ?? []),
        { body: found.body, replacedAt: now.toISOString() },
      ],
    })
    .where(and(eq(message.id, messageId), isNull(message.deletedAt)));
}

/** Hides it from both sides. The record stays, in case it is reported. */
export async function deleteMessage(messageId: string, userId: string) {
  await findOwnMessage(messageId, userId);
  await db
    .update(message)
    .set({ deletedAt: new Date() })
    .where(and(eq(message.id, messageId), isNull(message.deletedAt)));
}

/** The photo of a message, if this person may look at it. */
export async function findChatPhoto(
  messageId: string,
  viewer: { id: string; isAdmin: boolean }
) {
  const [found] = await db
    .select({
      publicId: message.photoPublicId,
      version: message.photoVersion,
      deletedAt: message.deletedAt,
      workerId: job_application.userId,
      ownerId: job.userId,
      jobDeletedAt: job.deleted_at,
    })
    .from(message)
    .innerJoin(job_application, eq(job_application.id, message.applicationId))
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(eq(message.id, messageId));
  if (!found?.publicId || !found.version) return null;

  const isSide = [found.workerId, found.ownerId].includes(viewer.id);
  const allowed =
    (isSide && !found.deletedAt && !found.jobDeletedAt) ||
    (viewer.isAdmin && (await isShownToModerators(messageId)));
  return allowed ? { publicId: found.publicId, version: found.version } : null;
}

const unreadBy = (userId: string) =>
  and(
    mine(userId),
    ne(message.senderId, userId),
    isNull(message.readAt),
    isNull(message.deletedAt)
  );

export async function countUnread(userId: string) {
  const [result] = await db
    .select({ unread: count() })
    .from(message)
    .innerJoin(job_application, eq(job_application.id, message.applicationId))
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(unreadBy(userId));
  return result.unread;
}

/** Every conversation with something in it, the latest first. */
export async function listConversations(userId: string) {
  const latest = await db
    .selectDistinctOn([message.applicationId], {
      applicationId: message.applicationId,
      body: message.body,
      deletedAt: message.deletedAt,
      sentAt: message.createdAt,
      senderId: message.senderId,
      workerId: job_application.userId,
      ownerId: job.userId,
      jobTitle: job.title,
    })
    .from(message)
    .innerJoin(job_application, eq(job_application.id, message.applicationId))
    .innerJoin(job, eq(job.id, job_application.jobId))
    .where(mine(userId))
    .orderBy(message.applicationId, desc(message.createdAt));
  if (latest.length === 0) return [];

  const otherOf = (item: (typeof latest)[number]) =>
    item.workerId === userId ? item.ownerId : item.workerId;
  const [people, unread] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, image: user.image })
      .from(user)
      .where(inArray(user.id, latest.map(otherOf))),
    db
      .select({ applicationId: message.applicationId, unread: count() })
      .from(message)
      .innerJoin(job_application, eq(job_application.id, message.applicationId))
      .innerJoin(job, eq(job.id, job_application.jobId))
      .where(unreadBy(userId))
      .groupBy(message.applicationId),
  ]);
  const byId = new Map(people.map((person) => [person.id, person]));
  const counts = new Map(unread.map((row) => [row.applicationId, row.unread]));

  return latest
    .sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime())
    .map((item) => ({
      applicationId: item.applicationId,
      jobTitle: item.jobTitle,
      other: byId.get(otherOf(item))!,
      preview: item.deletedAt
        ? "Message deleted"
        : item.body.slice(0, 140) || "Photo",
      mine: item.senderId === userId,
      sentAt: item.sentAt,
      unread: counts.get(item.applicationId) ?? 0,
    }));
}
