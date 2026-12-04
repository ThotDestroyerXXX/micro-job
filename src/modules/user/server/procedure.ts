import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";
import { getPublicProfile } from "./profile";

export const userRouter = createTRPCRouter({
  profile: protectedProcedure
    .input(z.object({ userId: z.string().min(1).max(100) }))
    .query(({ input, ctx }) =>
      getPublicProfile(input.userId, { id: ctx.userId, role: ctx.userRole })
    ),
});
