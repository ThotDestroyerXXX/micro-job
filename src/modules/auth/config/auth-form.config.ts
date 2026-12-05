import { z } from "zod";
import { MUST_AGREE } from "@/modules/legal/config/legal";

/** Matches the rules Better Auth enforces when a username is created. */
export const usernameSchema = z
  .string()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(
    /^[a-zA-Z0-9_.]+$/,
    "Username may only contain letters, numbers, underscores and dots"
  );

const password = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

export const loginSchema = z.object({
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username must be at most 30 characters"),
  password,
});

export type LoginFormData = z.infer<typeof loginSchema>;

export const LOGIN_FORM_FIELDS = [
  {
    name: "username" as const,
    label: "Username",
    placeholder: "johndoe",
    type: "text",
  },
  {
    name: "password" as const,
    label: "Password",
    placeholder: "••••••••",
    type: "password",
  },
] as const;

export const registerSchema = loginSchema
  .extend({
    username: usernameSchema,
    firstName: z.string().min(1, "First name is required").max(50),
    lastName: z.string().min(1, "Last name is required").max(50),
    email: z.email("Invalid email address"),
    confirmPassword: z.string(),
    agreed: z.boolean().refine((agreed) => agreed, MUST_AGREE),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;

export const REGISTER_FORM_FIELDS = [
  {
    name: "firstName" as const,
    label: "First Name",
    placeholder: "John",
    type: "text",
  },
  {
    name: "lastName" as const,
    label: "Last Name",
    placeholder: "Doe",
    type: "text",
  },
  {
    name: "email" as const,
    label: "Email",
    placeholder: "johndoe@example.com",
    type: "email",
  },
  ...LOGIN_FORM_FIELDS,
  {
    name: "confirmPassword" as const,
    label: "Confirm Password",
    placeholder: "••••••••",
    type: "password",
  },
] as const;

const newPassword = { password, confirmPassword: z.string() };
const matching = {
  check: (data: { password: string; confirmPassword: string }) =>
    data.password === data.confirmPassword,
  message: { message: "Passwords don't match", path: ["confirmPassword"] },
};

export const forgotPasswordSchema = z.object({
  email: z.email("Invalid email address"),
});

export const resetPasswordSchema = z
  .object({
    code: z.string().trim().min(6, "Enter the 6 digit code").max(10),
    ...newPassword,
  })
  .refine(matching.check, matching.message);
export type ResetPasswordData = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    ...newPassword,
  })
  .refine(matching.check, matching.message);
export type ChangePasswordData = z.infer<typeof changePasswordSchema>;
