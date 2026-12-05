import { z } from "zod";
import { photoRefSchema } from "@/modules/photo/config/photo.config";

export const MESSAGE_LIMIT = 1000;
/** How long after sending the text can still be changed. */
export const EDIT_MINUTES = 15;

export const canStillEdit = (sentAt: Date, now = new Date()) =>
  now.getTime() - sentAt.getTime() < EDIT_MINUTES * 60 * 1000;

/** How many messages a conversation shows before earlier ones are asked for. */
export const MESSAGES_PER_PAGE = 50;

export const threadSchema = z.object({
  applicationId: z.string().min(1).max(100),
});

export const conversationSchema = threadSchema.extend({
  /** Show everything from this message on, rather than only the latest */
  since: z.string().min(1).max(100).optional(),
});

const text = z
  .string()
  .trim()
  .max(MESSAGE_LIMIT, `A message can be at most ${MESSAGE_LIMIT} characters`);

const NOTHING = "Write a message first";

/** Text, a photo, or both. */
export const messageSchema = threadSchema
  .extend({ body: text.default(""), photo: photoRefSchema.optional() })
  .refine((message) => message.body || message.photo, {
    message: NOTHING,
    path: ["body"],
  });

export const messageIdSchema = z.object({
  messageId: z.string().min(1).max(100),
});

export const editMessageSchema = messageIdSchema.extend({
  body: text.min(1, NOTHING),
});

/** What one side may receive about the other once work was accepted. */
export interface Contact {
  email: string;
  phone: string | null;
}
