import { z } from "zod";
import { usernameSchema as username } from "@/modules/auth/config/auth-form.config";

const bio = z.string().max(1000, "Bio is too long").optional();
const location = z.string().max(200, "Location is too long").optional();
// Set together with the location when a suggestion is picked
const latitude = z.number().min(-90).max(90).nullable().optional();
const longitude = z.number().min(-180).max(180).nullable().optional();

/** Empty to have none. Kept with the country code, which WhatsApp needs. */
export const phoneInputSchema = z.object({
  phone: z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s().-]/g, ""))
    .refine((value) => !value || /^\+[1-9]\d{6,14}$/.test(value), {
      message:
        "Start with + and the country code, for example +62 812 3456 7890",
    }),
});
export type PhoneFormData = z.infer<typeof phoneInputSchema>;

export const basicInformationSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().max(50),
  username,
  bio,
  location,
  latitude,
  longitude,
});
export type BasicInformationFormData = z.infer<typeof basicInformationSchema>;

/** API input: first and last name arrive joined. */
export const profileInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(101),
  username,
  bio,
  location,
  latitude,
  longitude,
});

export const userSkillsSchema = z.object({
  skills: z
    .array(
      z.object({
        name: z.string().min(1, "Skill name is required").max(50),
        years: z
          .number()
          .min(1, "Years of experience must be at least 1")
          .max(50),
      })
    )
    .max(50, "Too many skills"),
});
export type UserSkillsFormData = z.infer<typeof userSkillsSchema>;
