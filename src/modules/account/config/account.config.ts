import { z } from "zod";

const password = z.string().min(1, "Enter your password").max(128);

const newEmail = z
  .email("Enter a valid email address")
  .max(200)
  .transform((value) => value.toLowerCase());

export const deleteAccountSchema = z.object({ password });

export const requestEmailChangeSchema = z.object({ password, newEmail });

export const confirmEmailChangeSchema = z.object({
  newEmail,
  code: z.string().trim().min(6, "Enter the 6 digit code").max(10),
});

/** How a notice names an address without repeating it. */
export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}***@${domain}`;
}
