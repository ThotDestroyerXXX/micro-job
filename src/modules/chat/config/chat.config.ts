import { z } from "zod";

export const MESSAGE_LIMIT = 1000;

export const threadSchema = z.object({
  applicationId: z.string().min(1).max(100),
});

export const messageSchema = threadSchema.extend({
  body: z
    .string()
    .trim()
    .min(1, "Write a message first")
    .max(MESSAGE_LIMIT, `A message can be at most ${MESSAGE_LIMIT} characters`),
});

/** What one side may receive about the other once work was accepted. */
export interface Contact {
  email: string;
  phone: string | null;
}
