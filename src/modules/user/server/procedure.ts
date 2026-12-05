import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { cursorSchema } from "@/lib/paging";
import { getPublicProfile, moreOpenJobs, moreReviews } from "./profile";

const page = z.object({
  userId: z.string().min(1).max(100),
  cursor: cursorSchema,
});

const viewerOf = (ctx: { userId: string; userRole: string | null }) => ({
  id: ctx.userId,
  role: ctx.userRole,
});

export const userRouter = createTRPCRouter({
  reviews: protectedProcedure
    .input(page)
    .query(({ input, ctx }) =>
      moreReviews(input.userId, viewerOf(ctx), input.cursor)
    ),

  openJobs: protectedProcedure
    .input(page)
    .query(({ input, ctx }) =>
      moreOpenJobs(input.userId, viewerOf(ctx), input.cursor)
    ),

  profile: protectedProcedure
    .input(z.object({ userId: z.string().min(1).max(100) }))
    .query(({ input, ctx }) =>
      getPublicProfile(input.userId, { id: ctx.userId, role: ctx.userRole })
    ),
});
