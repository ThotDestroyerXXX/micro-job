import { authClient } from "@/lib/auth-client";
import { authErrorMessage } from "./auth-error";

/** Emails a new verification code to the signed-in user. */
export async function sendVerificationCode(): Promise<{ error?: string }> {
  const { data: session } = await authClient.getSession();
  if (!session) return { error: "Please log in again." };

  const { error } = await authClient.emailOtp.sendVerificationOtp({
    email: session.user.email,
    type: "email-verification",
  });
  return error ? { error: authErrorMessage(error) } : {};
}
