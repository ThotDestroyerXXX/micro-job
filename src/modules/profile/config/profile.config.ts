import { z } from "zod";

const username = z
  .string()
  .min(3, "Username must be at least 3 characters")
  .max(30, "Username must be at most 30 characters");
const bio = z.string().max(1000, "Bio is too long").optional();
const location = z.string().max(200, "Location is too long").optional();

export const basicInformationSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(50),
  lastName: z.string().min(1, "Last name is required").max(50),
  username,
  bio,
  location,
});

/** API input: first and last name arrive joined. */
export const profileInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(101),
  username,
  bio,
  location,
});
export type BasicInformationFormData = z.infer<typeof basicInformationSchema>;
export const BASIC_INFORMATION_FORM_FIELDS = [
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
    name: "username" as const,
    label: "Username",
    placeholder: "johndoe",
    type: "text",
  },
  {
    name: "bio" as const,
    label: "Bio",
    placeholder: "Tell us about yourself...",
    type: "textarea",
  },
  {
    name: "location" as const,
    label: "Location",
    placeholder: "City, Country",
    type: "text",
  },
] as const;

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

export const USER_SKILLS_FORM_FIELDS = [
  {
    name: "skills" as const,
    label: "Skills",
    placeholder: "e.g. JavaScript, React",
    type: "text",
  },
  {
    name: "years" as const,
    label: "Years of Experience",
    placeholder: "e.g. 3",
    type: "number",
  },
] as const;
