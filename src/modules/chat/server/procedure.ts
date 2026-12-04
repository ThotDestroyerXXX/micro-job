import {
  createTRPCRouter,
  protectedProcedure,
  verifiedProcedure,
} from "@/trpc/init";
import { messageSchema, threadSchema } from "../config/chat.config";
import {
  countUnread,
  getConversation,
  listConversations,
  sendMessage,
} from "./chat";

export const chatRouter = createTRPCRouter({
  conversations: protectedProcedure.query(({ ctx }) =>
    listConversations(ctx.userId)
  ),

  unreadCount: protectedProcedure.query(({ ctx }) => countUnread(ctx.userId)),

  conversation: protectedProcedure
    .input(threadSchema)
    .query(({ input, ctx }) =>
      getConversation(input.applicationId, ctx.userId)
    ),

  send: verifiedProcedure
    .input(messageSchema)
    .mutation(async ({ input, ctx }) => {
      await sendMessage(input.applicationId, ctx.userId, input.body);
    }),
});
