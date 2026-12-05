import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { z } from "zod";
import db from "@/db";
import { DAYS } from "@/db/enums";
import { user, user_availability } from "@/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  phoneInputSchema,
  profileInputSchema,
  userSkillsSchema,
} from "../config/profile.config";
import { auth } from "@/lib/auth";
import { TRPCError } from "@trpc/server";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";

export const profileRouter = createTRPCRouter({
  changeAccepting: protectedProcedure
    .input(
      z.object({
        isAcceptingJobs: z.boolean(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await db
        .update(user)
        .set({ isAcceptingJobs: input.isAcceptingJobs })
        .where(eq(user.id, ctx.userId));
    }),

  updateUserAvailability: protectedProcedure
    .input(
      z.object({
        dayOfWeek: z.enum(DAYS),
        isBusy: z.boolean(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { dayOfWeek, isBusy } = input;

      await db
        .insert(user_availability)
        .values({
          id: randomUUID(),
          userId: ctx.userId,
          day_of_week: dayOfWeek,
          isBusy,
        })
        .onConflictDoUpdate({
          target: [user_availability.userId, user_availability.day_of_week],
          set: { isBusy, updatedAt: new Date() },
        });
    }),

  /** The signed-in user's own weekly availability. */
  getUserAvailability: protectedProcedure.query(async ({ ctx }) => {
    return db
      .select()
      .from(user_availability)
      .where(eq(user_availability.userId, ctx.userId));
  }),

  updateUserProfile: protectedProcedure
    .input(profileInputSchema)
    .mutation(async ({ input, ctx }) => {
      const { name, bio, location, username, latitude, longitude } = input;
      const [current] = await db
        .select({
          username: user.username,
          displayUsername: user.displayUsername,
        })
        .from(user)
        .where(eq(user.id, ctx.userId));
      const isNewUsername =
        username !== (current.displayUsername ?? current.username);

      // Better Auth validates usernames, lowercases them and keeps them unique;
      // writing the column directly would break signing in.
      try {
        await auth.api.updateUser({
          headers: await headers(),
          body: {
            name,
            ...(isNewUsername && { username, displayUsername: username }),
          },
        });
      } catch (error) {
        if (!(error instanceof APIError)) throw error;
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: error.body?.message ?? "Could not update the profile",
        });
      }

      await db
        .update(user)
        .set({
          bio,
          location,
          // Left alone unless the form sent them
          ...(latitude !== undefined && {
            latitude: latitude?.toString() ?? null,
          }),
          ...(longitude !== undefined && {
            longitude: longitude?.toString() ?? null,
          }),
        })
        .where(eq(user.id, ctx.userId));
    }),

  updatePhone: protectedProcedure
    .input(phoneInputSchema)
    .mutation(async ({ input, ctx }) => {
      await db
        .update(user)
        // Never verified: it is only shown to people accepted for work
        .set({ phoneNumber: input.phone || null })
        .where(eq(user.id, ctx.userId));
    }),

  updateUserSkills: protectedProcedure
    .input(userSkillsSchema)
    .mutation(async ({ input, ctx }) => {
      await db
        .update(user)
        .set({ skills: input.skills })
        .where(eq(user.id, ctx.userId));
    }),
});
