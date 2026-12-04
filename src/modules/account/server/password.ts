import { TRPCError } from "@trpc/server";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { withinLimit } from "@/db/usage-limit";
import { auth } from "@/lib/auth";

const ATTEMPTS = 10;
const WINDOW = 15 * 60 * 1000;

/** Asks again for the password before something that cannot easily be undone. */
export async function requirePassword(userId: string, password: string) {
  // Calls made from the server skip the library's own rate limit
  const allowed = await withinLimit(`password:${userId}`, {
    max: ATTEMPTS,
    windowMs: WINDOW,
  });
  if (!allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "Too many attempts. Please wait a few minutes and try again.",
    });
  }
  try {
    await auth.api.verifyPassword({
      headers: await headers(),
      body: { password },
    });
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "That password is not correct.",
    });
  }
}
