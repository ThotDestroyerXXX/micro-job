import {
  createTRPCRouter,
  protectedProcedure,
  verifiedProcedure,
} from "@/trpc/init";
import {
  editMessageSchema,
  messageIdSchema,
  conversationSchema,
  messageSchema,
} from "../config/chat.config";
import {
  countUnread,
  deleteMessage,
  editMessage,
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
    .input(conversationSchema)
    .query(({ input, ctx }) =>
      getConversation(input.applicationId, ctx.userId, input.since)
    ),

  send: verifiedProcedure
    .input(messageSchema)
    .mutation(async ({ input, ctx }) => {
      await sendMessage(
        input.applicationId,
        ctx.userId,
        input.body,
        input.photo
      );
    }),

  edit: verifiedProcedure
    .input(editMessageSchema)
    .mutation(async ({ input, ctx }) => {
      await editMessage(input.messageId, ctx.userId, input.body);
    }),

  remove: protectedProcedure
    .input(messageIdSchema)
    .mutation(async ({ input, ctx }) => {
      await deleteMessage(input.messageId, ctx.userId);
    }),
});
