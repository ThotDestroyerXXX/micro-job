import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import {
  confirmEmailChangeSchema,
  deleteAccountSchema,
  requestEmailChangeSchema,
} from "../config/account.config";
import { deleteAccount, deletionBlockers } from "./delete";
import { confirmEmailChange, requestEmailChange } from "./email";

export const accountRouter = createTRPCRouter({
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
