/**
 * Switching a kind of email off from the email itself, without signing in. The
 * link carries a signature, so it works for that person and that kind only.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import type { EmailGroup } from "../config/preferences";

function sign(userId: string, group: EmailGroup, secret: string) {
  return createHmac("sha256", secret)
    .update(`unsubscribe:${userId}:${group}`)
    .digest("base64url");
}

/** The query string of an unsubscribe link, or null without a secret. */
export function unsubscribeQuery(userId: string, group: EmailGroup) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  return new URLSearchParams({
    u: userId,
    g: group,
    s: sign(userId, group, secret),
  }).toString();
}

export function isValidUnsubscribe(
  userId: string,
  group: EmailGroup,
  signature: string
) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(sign(userId, group, secret));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
