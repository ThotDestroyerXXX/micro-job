import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { blockMember, listBlocked, unblockMember } from "./block";

const member = z.object({ userId: z.string().min(1).max(100) });

export const blockRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) => listBlocked(ctx.userId)),

  add: protectedProcedure.input(member).mutation(async ({ input, ctx }) => {
    await blockMember(ctx.userId, input.userId);
    return { message: "Member blocked" };
  }),

  remove: protectedProcedure.input(member).mutation(async ({ input, ctx }) => {
    await unblockMember(ctx.userId, input.userId);
    return { message: "Member unblocked" };
  }),
});
