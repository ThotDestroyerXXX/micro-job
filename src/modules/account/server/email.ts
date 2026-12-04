/** Moving an account to another email address. */
import { TRPCError } from "@trpc/server";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import db from "@/db";
import { user } from "@/db/schema";
import { withinLimit } from "@/db/usage-limit";
import { auth } from "@/lib/auth";
import { notifyAddress } from "@/modules/notification/server/notify";
import { maskEmail } from "../config/account.config";
import { requirePassword } from "./password";

const CODES_PER_HOUR = 5;
const HOUR = 60 * 60 * 1000;

const CODE_PROBLEMS: Record<string, string> = {
  INVALID_OTP: "That code is not right.",
  OTP_EXPIRED: "That code has expired. Ask for a new one.",
  TOO_MANY_ATTEMPTS: "Too many wrong codes. Ask for a new one.",
};

const badRequest = (message: string) =>
  new TRPCError({ code: "BAD_REQUEST", message });

async function currentAddress(userId: string) {
  const [found] = await db
    .select({ email: user.email, verified: user.emailVerified })
    .from(user)
    .where(eq(user.id, userId));
  return found;
}

/**
 * Sends a code to the new address. Nothing here tells whether the address
 * already has an account: then no code is sent, and the reply is the same.
 */
export async function requestEmailChange(
  userId: string,
  password: string,
  newEmail: string
) {
  await requirePassword(userId, password);
  if ((await currentAddress(userId)).email === newEmail) {
    throw badRequest("That is already your email address.");
  }
  const allowed = await withinLimit(`email-change:${userId}`, {
    max: CODES_PER_HOUR,
    windowMs: HOUR,
  });
  if (!allowed) {
    throw new TRPCError({
      code: "TOO_MANY_REQUESTS",
      message: "You have asked for many codes. Please try again later.",
    });
  }
  await auth.api.requestEmailChangeEmailOTP({
    headers: await headers(),
    body: { newEmail },
  });
}

export async function confirmEmailChange(
  userId: string,
  newEmail: string,
  code: string
) {
  const before = await currentAddress(userId);
  try {
    await auth.api.changeEmailEmailOTP({
      headers: await headers(),
      body: { newEmail, otp: code },
    });
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    throw badRequest(
      CODE_PROBLEMS[error.body?.code ?? ""] ??
        "The address could not be changed. Ask for a new code."
    );
  }
  // Whoever reads the old mailbox should learn of it. Only a proven address
  if (before.verified) {
    notifyAddress(before.email, {
      subject: "Your MicroJob email address was changed",
      body: `Your account now uses ${maskEmail(newEmail)}. If you did not do this, reply to this message.`,
    });
  }
}
