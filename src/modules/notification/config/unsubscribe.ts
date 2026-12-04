import { z } from "zod";
import { EMAIL_GROUPS } from "./preferences";

export const unsubscribeSchema = z.object({
  userId: z.string().min(1).max(100),
  group: z.enum(EMAIL_GROUPS),
  signature: z.string().min(1).max(100),
});
export type Unsubscribe = z.infer<typeof unsubscribeSchema>;

/** Reads the short names used in the link. Null if any part is wrong. */
export function readUnsubscribe(query: {
  u?: unknown;
  g?: unknown;
  s?: unknown;
}) {
  const parsed = unsubscribeSchema.safeParse({
    userId: query.u,
    group: query.g,
    signature: query.s,
  });
  return parsed.success ? parsed.data : null;
}
