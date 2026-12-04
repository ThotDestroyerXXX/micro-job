import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import db from "@/db";
import { notification } from "@/db/schema";
import { createTRPCRouter, protectedProcedure } from "@/trpc/init";

const unreadOf = (userId: string) =>
  and(eq(notification.userId, userId), isNull(notification.readAt));

export const notificationRouter = createTRPCRouter({
  unreadCount: protectedProcedure.query(({ ctx }) =>
    db.$count(notification, unreadOf(ctx.userId))
  ),

  list: protectedProcedure.query(({ ctx }) =>
    db
      .select({
        id: notification.id,
        type: notification.type,
        title: notification.title,
        body: notification.body,
        link: notification.link,
        readAt: notification.readAt,
        createdAt: notification.createdAt,
      })
      .from(notification)
      .where(eq(notification.userId, ctx.userId))
      .orderBy(desc(notification.createdAt))
      .limit(20)
  ),

  markRead: protectedProcedure
    .input(z.object({ id: z.string().min(1).max(100) }))
    .mutation(async ({ input, ctx }) => {
      await db
        .update(notification)
        .set({ readAt: new Date() })
        .where(and(unreadOf(ctx.userId), eq(notification.id, input.id)));
    }),

  markAllRead: protectedProcedure.mutation(async ({ ctx }) => {
    await db
      .update(notification)
      .set({ readAt: new Date() })
      .where(unreadOf(ctx.userId));
  }),
});
