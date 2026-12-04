import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { z } from "zod";
import db from "@/db";
import { dayEnum, user, user_availability } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import {
  profileInputSchema,
  userSkillsSchema,
} from "../config/profile.config";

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
        dayOfWeek: z.enum(dayEnum.enumValues),
        isBusy: z.boolean(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const { dayOfWeek, isBusy } = input;
      const ownDay = and(
        eq(user_availability.userId, ctx.userId),
        eq(user_availability.day_of_week, dayOfWeek)
      );

      const updated = await db
        .update(user_availability)
        .set({ isBusy })
        .where(ownDay)
        .returning({ id: user_availability.id });

      if (updated.length === 0) {
        await db.insert(user_availability).values({
          id: randomUUID(),
          userId: ctx.userId,
          day_of_week: dayOfWeek,
          isBusy,
        });
      }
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
      const { name, bio, location, username } = input;
      await db
        .update(user)
        .set({ name, bio, location, username })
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
