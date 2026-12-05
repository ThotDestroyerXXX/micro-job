import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import db from "@/db";
import { user } from "@/db/schema";
import { withinLimit } from "@/db/usage-limit";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { PHOTO_KINDS, photoRefSchema } from "../config/photo.config";
import {
  createUploadTicket,
  PhotosUnavailable,
  publicIdOf,
  verifyUpload,
} from "./cloudinary";
import { deleteUnusedPhotos, rememberUpload } from "./photos";

const HOUR = 60 * 60 * 1000;
const PER_USER_PER_HOUR = 40;
// Keeps a flood of accounts from using up the free plan
const SITE_PER_DAY = 300;

const unavailable = () =>
  new TRPCError({
    code: "PRECONDITION_FAILED",
    message: "Photo uploads are not available right now.",
  });

function orUnavailable<T>(run: () => T) {
  try {
    return run();
  } catch (error) {
    if (!(error instanceof PhotosUnavailable)) throw error;
    console.error(error.message);
    throw unavailable();
  }
}

export const photoRouter = createTRPCRouter({
  createUpload: protectedProcedure
    .input(z.object({ kind: z.enum(PHOTO_KINDS) }))
    .mutation(async ({ input, ctx }) => {
      const today = new Date().toISOString().slice(0, 10);
      const allowed =
        (await withinLimit(`uploads:${ctx.userId}`, {
          max: PER_USER_PER_HOUR,
          windowMs: HOUR,
        })) &&
        (await withinLimit(`uploads-day:${today}`, {
          max: SITE_PER_DAY,
          windowMs: 24 * HOUR,
        }));
      if (!allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: "Too many uploads. Please try again later.",
        });
      }
      const ticket = orUnavailable(() =>
        createUploadTicket(ctx.userId, input.kind)
      );
      await rememberUpload(ticket.publicId, ctx.userId);
      return ticket;
    }),

  /** Sets or removes the signed-in user's profile photo. */
  setAvatar: protectedProcedure
    .input(z.object({ photo: photoRefSchema.nullable() }))
    .mutation(async ({ input, ctx }) => {
      const url =
        input.photo &&
        orUnavailable(() => verifyUpload(ctx.userId, input.photo!, "avatar"));
      if (input.photo && !url) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The photo could not be verified. Please try again.",
        });
      }

      const [previous] = await db
        .select({ image: user.image })
        .from(user)
        .where(eq(user.id, ctx.userId));
      await db
        .update(user)
        .set({ image: url, updatedAt: new Date() })
        .where(eq(user.id, ctx.userId));

      const replaced = previous?.image && publicIdOf(previous.image);
      if (replaced && previous.image !== url) {
        await deleteUnusedPhotos([replaced]);
      }
      return { image: url };
    }),
});
