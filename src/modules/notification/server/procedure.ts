import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import db from "@/db";
import { notification } from "@/db/schema";
import { PAGE_SIZE, pageSchema, toPage } from "@/lib/paging";
import {
  baseProcedure,
  createTRPCRouter,
  protectedProcedure,
} from "@/trpc/init";
import { TRPCError } from "@trpc/server";
import { EMAIL_GROUPS } from "../config/preferences";
import { unsubscribeSchema } from "../config/unsubscribe";
import { getPreferences, setPreference } from "./preferences";
import { isValidUnsubscribe } from "./unsubscribe";

const unreadOf = (userId: string) =>
  and(eq(notification.userId, userId), isNull(notification.readAt));

export const notificationRouter = createTRPCRouter({
  preferences: protectedProcedure.query(({ ctx }) =>
    getPreferences(ctx.userId)
  ),

  setPreference: protectedProcedure
    .input(z.object({ group: z.enum(EMAIL_GROUPS), enabled: z.boolean() }))
    .mutation(({ input, ctx }) =>
      setPreference(ctx.userId, input.group, input.enabled)
    ),

  // Open to the signed-out on purpose: the signature says who asks, and the
  // only thing it can do is stop one kind of email
  unsubscribe: baseProcedure
    .input(unsubscribeSchema)
    .mutation(async ({ input }) => {
      if (!isValidUnsubscribe(input.userId, input.group, input.signature)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This link is not valid.",
        });
      }
      await setPreference(input.userId, input.group, false);
    }),

  unreadCount: protectedProcedure.query(({ ctx }) =>
    db.$count(notification, unreadOf(ctx.userId))
  ),

  list: protectedProcedure.input(pageSchema).query(async ({ input, ctx }) => {
    const offset = input.cursor ?? 0;
    const rows = await db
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
      .orderBy(desc(notification.createdAt), asc(notification.id))
      .limit(PAGE_SIZE + 1)
      .offset(offset);
    return toPage(rows, offset);
  }),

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
