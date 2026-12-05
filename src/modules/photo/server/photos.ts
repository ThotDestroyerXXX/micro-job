import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, like, lt, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import db from "@/db";
import { job, job_image, message, pending_upload, user } from "@/db/schema";
import type { PhotoRef } from "../config/photo.config";
import { destroyPhoto, verifyUpload } from "./cloudinary";

export interface StoredPhoto {
  publicId: string;
  url: string;
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const rejected = (message: string) =>
  new TRPCError({ code: "BAD_REQUEST", message });

/** A job's photos, cover first. */
export function jobPhotos(jobId: string): Promise<StoredPhoto[]> {
  return db
    .select({ publicId: job_image.publicId, url: job_image.url })
    .from(job_image)
    .where(eq(job_image.jobId, jobId))
    .orderBy(asc(job_image.position));
}

/**
 * Turns what the browser sent into photos that may be stored: either already on
 * one of this user's jobs (editing or duplicating), or a proven new upload.
 */
export async function resolveJobPhotos(
  userId: string,
  refs: PhotoRef[]
): Promise<StoredPhoto[]> {
  if (refs.length === 0) return [];
  const names = refs.map((ref) => ref.publicId);
  if (new Set(names).size !== names.length) {
    throw rejected("The same photo was added twice");
  }

  const known = await db
    .select({ publicId: job_image.publicId, url: job_image.url })
    .from(job_image)
    .innerJoin(job, eq(job.id, job_image.jobId))
    .where(and(eq(job.userId, userId), inArray(job_image.publicId, names)));
  const stored = new Map(known.map((photo) => [photo.publicId, photo.url]));

  return refs.map((ref) => {
    const url = stored.get(ref.publicId) ?? verifyUpload(userId, ref, "job");
    if (!url) throw rejected("A photo could not be verified. Add it again.");
    return { publicId: ref.publicId, url };
  });
}

/** Replaces a job's photos and returns the names that were taken off it. */
export async function replaceJobPhotos(
  tx: Transaction,
  jobId: string,
  photos: StoredPhoto[]
) {
  const previous = await tx
    .delete(job_image)
    .where(eq(job_image.jobId, jobId))
    .returning({ publicId: job_image.publicId });
  if (photos.length > 0) {
    await tx.insert(job_image).values(
      photos.map((photo, position) => ({
        id: randomUUID(),
        jobId,
        position,
        ...photo,
      }))
    );
  }
  const kept = new Set(photos.map((photo) => photo.publicId));
  return previous
    .map((photo) => photo.publicId)
    .filter((publicId) => !kept.has(publicId));
}

async function isInUse(publicId: string) {
  // A deleted message keeps its photo, for a moderator looking into a report
  const [inChat] = await db
    .select({ id: message.id })
    .from(message)
    .where(eq(message.photoPublicId, publicId))
    .limit(1);
  if (inChat) return true;
  const [onJob] = await db
    .select({ id: job_image.id })
    .from(job_image)
    .where(eq(job_image.publicId, publicId))
    .limit(1);
  if (onJob) return true;
  const [onProfile] = await db
    .select({ id: user.id })
    .from(user)
    .where(like(user.image, `%/${publicId}`))
    .limit(1);
  return !!onProfile;
}

/** Notes a file to be looked at again a day from now. */
export async function rememberUpload(publicId: string, userId?: string) {
  await db
    .insert(pending_upload)
    .values({ publicId, userId })
    .onConflictDoNothing();
}

/**
 * Deletes files that nothing shows any more (a duplicated job shares its files).
 * A failure never fails the action: the daily job tries again.
 */
export async function deleteUnusedPhotos(publicIds: string[]) {
  for (const publicId of publicIds) {
    try {
      if (!(await isInUse(publicId))) await destroyPhoto(publicId);
    } catch (error) {
      console.error("Could not delete a photo:", publicId, error);
      await rememberUpload(publicId).catch(console.error);
    }
  }
}

// An upload can only be finished within an hour of its permission, and is
// attached right after. A day is far beyond both
const GRACE = 24 * 60 * 60 * 1000;
const PER_RUN = 50;

/** Deletes uploads that were never used. Returns how many files it deleted. */
export async function cleanUpUploads(now = new Date()) {
  const due = await db
    .select({ publicId: pending_upload.publicId })
    .from(pending_upload)
    .where(lt(pending_upload.createdAt, new Date(now.getTime() - GRACE)))
    // Those that failed go to the back of the line
    .orderBy(
      sql`coalesce(${pending_upload.lastTriedAt}, ${pending_upload.createdAt})`
    )
    .limit(PER_RUN);

  let deleted = 0;
  for (const { publicId } of due) {
    const record = eq(pending_upload.publicId, publicId);
    try {
      if (!(await isInUse(publicId))) {
        await destroyPhoto(publicId);
        deleted += 1;
      }
      await db.delete(pending_upload).where(record);
    } catch (error) {
      console.error("Could not clean up an upload:", publicId, error);
      await db.update(pending_upload).set({ lastTriedAt: now }).where(record);
    }
  }
  return deleted;
}
