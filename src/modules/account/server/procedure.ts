import { eq } from "drizzle-orm";
import { z } from "zod";
import db from "@/db";
import { user } from "@/db/schema";
import { TERMS_VERSION } from "@/modules/legal/config/legal";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import {
  confirmEmailChangeSchema,
  deleteAccountSchema,
  requestEmailChangeSchema,
} from "../config/account.config";
import { deleteAccount, deletionBlockers } from "./delete";
import { confirmEmailChange, requestEmailChange } from "./email";

export const accountRouter = createTRPCRouter({
  acceptTerms: protectedProcedure
    // Only the version in force can be agreed to
    .input(z.object({ version: z.literal(TERMS_VERSION) }))
    .mutation(async ({ input, ctx }) => {
      await db
        .update(user)
        .set({ termsVersion: input.version, termsAcceptedAt: new Date() })
        .where(eq(user.id, ctx.userId));
    }),

  deletionBlockers: protectedProcedure.query(({ ctx }) =>
    deletionBlockers(ctx.userId)
  ),

  delete: protectedProcedure
    .input(deleteAccountSchema)
    .mutation(async ({ input, ctx }) => {
      await deleteAccount(ctx.userId, input.password);
      return { message: "Your account was deleted." };
    }),

  requestEmailChange: protectedProcedure
    .input(requestEmailChangeSchema)
    .mutation(async ({ input, ctx }) => {
      await requestEmailChange(ctx.userId, input.password, input.newEmail);
      return {
        message: "If that address is free, a code is on its way to it.",
      };
    }),

  confirmEmailChange: protectedProcedure
    .input(confirmEmailChangeSchema)
    .mutation(async ({ input, ctx }) => {
      await confirmEmailChange(ctx.userId, input.newEmail, input.code);
      return { message: "Your email address was changed." };
    }),
});
