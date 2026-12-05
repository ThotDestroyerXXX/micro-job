import { z } from "zod";
import { cursorSchema } from "@/lib/paging";
import {
  createTRPCRouter,
  protectedProcedure,
  verifiedProcedure,
} from "@/trpc/init";
import {
  applicationIdSchema,
  completionSchema,
  reasonSchema,
  reviewSchema,
} from "../config/application.config";
import { APPLICATION_TAB_IDS } from "../config/lists";
import {
  cancel,
  confirmCompletion,
  disputeCompletion,
  requestCompletion,
  setPaymentReceived,
  withdraw,
  writeReview,
} from "./lifecycle";
import { getReputation, listEarnings, listOwnApplications } from "./queries";

const withReason = applicationIdSchema.extend({ reason: reasonSchema });

export const applicationRouter = createTRPCRouter({
  mine: protectedProcedure
    .input(
      z
        .object({
          tab: z.enum(APPLICATION_TAB_IDS).default("all"),
          cursor: cursorSchema,
        })
        .prefault({})
    )
    .query(({ input, ctx }) => listOwnApplications(ctx.userId, input)),

  earnings: protectedProcedure.query(({ ctx }) => listEarnings(ctx.userId)),

  reputation: protectedProcedure.query(({ ctx }) => getReputation(ctx.userId)),

  withdraw: protectedProcedure
    .input(applicationIdSchema)
    .mutation(async ({ input, ctx }) => {
      await withdraw(input.applicationId, ctx.userId);
      return { message: "Application withdrawn" };
    }),

  cancel: protectedProcedure
    .input(withReason)
    .mutation(async ({ input, ctx }) => {
      await cancel(input.applicationId, ctx.userId, input.reason);
      return { message: "Work cancelled" };
    }),

  requestCompletion: protectedProcedure
    .input(applicationIdSchema.extend(completionSchema.shape))
    .mutation(async ({ input, ctx }) => {
      const { applicationId, ...worth } = input;
      await requestCompletion(applicationId, ctx.userId, worth);
      return { message: "Marked as done. The other side has been asked." };
    }),

  confirmCompletion: protectedProcedure
    .input(applicationIdSchema)
    .mutation(async ({ input, ctx }) => {
      await confirmCompletion(input.applicationId, ctx.userId);
      return { message: "Work confirmed as complete" };
    }),

  disputeCompletion: protectedProcedure
    .input(withReason)
    .mutation(async ({ input, ctx }) => {
      await disputeCompletion(input.applicationId, ctx.userId, input.reason);
      return { message: "The other side has been told it is not done" };
    }),

  review: verifiedProcedure
    .input(applicationIdSchema.extend(reviewSchema.shape))
    .mutation(async ({ input, ctx }) => {
      const { applicationId, ...review } = input;
      const { revealed } = await writeReview(applicationId, ctx.userId, review);
      return {
        message: revealed
          ? "Review saved. Both reviews can now be read."
          : "Review saved. It stays hidden until theirs is in, or time runs out.",
      };
    }),

  setPaymentReceived: protectedProcedure
    .input(applicationIdSchema.extend({ received: z.boolean() }))
    .mutation(async ({ input, ctx }) => {
      await setPaymentReceived(input.applicationId, ctx.userId, input.received);
      return {
        message: input.received ? "Marked as paid" : "Marked as not yet paid",
      };
    }),
});
