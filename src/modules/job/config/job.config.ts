import {
  DAYS,
  JOB_TYPES,
  LOCATION_TYPES,
  EXPERIENCE_LEVELS,
  PAYMENT_TYPES,
  PAYMENT_METHODS,
  JOB_CATEGORIES,
} from "@/db/enums";
import { z } from "zod";
import { currentDay, toDateString } from "@/lib/dates";

const jobFields = z.object({
  title: z
    .string()
    .min(1, "Job title is required")
    .max(120, "Job title must be at most 120 characters"),
  category: z.enum(JOB_CATEGORIES, "Job category is required"),
  job_type: z.enum(JOB_TYPES, "Job type is required"),
  short_description: z
    .string()
    .min(10, "Short description must be at least 10 characters")
    .max(200, "Short description must be at most 200 characters"),
  description: z
    .string()
    .min(20, "Job description must be at least 20 characters")
    .max(5000, "Job description must be at most 5000 characters"),
  location_type: z.enum(LOCATION_TYPES, "Location type is required"),
  address: z.string().max(300, "Address is too long").optional(),
  area: z.string().max(200).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  schedule: z
    .array(
      z
        .object({
          day: z.enum(DAYS, "Day is required"),
          start_time: z.iso.time("Start time is required"),
          end_time: z.iso.time("End time is required"),
        })
        .refine((entry) => entry.start_time < entry.end_time, {
          message: "Start time must be before end time",
          path: ["end_time"],
        })
    )
    .nonempty("At least one schedule entry is required")
    .max(14, "Too many schedule entries"),
  required_skills: z
    .array(z.string().min(1, "Skill is required").max(50))
    .max(20, "At most 20 skills"),
  experience_level: z.enum(EXPERIENCE_LEVELS, "Experience level is required"),
  requirements: z.string().max(1000, "Requirements are too long").optional(),
  pay_amount: z
    .number()
    .min(0, "Pay amount must be a positive number")
    .max(99_999_999, "Pay amount is too large"),
  pay_type: z.enum(PAYMENT_TYPES, "Pay type is required"),
  preferred_payment_method: z.enum(
    PAYMENT_METHODS,
    "Preferred payment method is required"
  ),
  workers_needed: z
    .number()
    .int("Workers needed must be a whole number")
    .min(1, "At least one worker is required")
    .max(1000, "At most 1000 workers"),
  is_visible: z.boolean().default(true).nonoptional(),
  is_active: z.boolean().default(true).nonoptional(),
});

interface JobRuleFields {
  start_date: unknown;
  end_date: unknown;
  expires_at: unknown;
  location_type: string;
  address?: string;
  area?: string;
  latitude?: number;
  longitude?: number;
}

/** Rules spanning several fields, shared by the form and the API. */
function withJobRules<T extends z.ZodType<JobRuleFields>>(
  schema: T,
  toDay: (value: unknown) => string,
  earliestDeadline: () => string
) {
  return schema
    .refine((data) => toDay(data.start_date) <= toDay(data.end_date), {
      message: "Start date must be before or the same as end date",
      path: ["end_date"],
    })
    .refine((data) => toDay(data.expires_at) >= earliestDeadline(), {
      message: "Deadline cannot be in the past",
      path: ["expires_at"],
    })
    .refine(
      (data) => data.location_type === "remote" || !!data.address?.trim(),
      { message: "Address is required unless remote", path: ["address"] }
    )
    .refine(
      (data) =>
        data.location_type === "remote" ||
        (!!data.area &&
          data.latitude !== undefined &&
          data.longitude !== undefined),
      { message: "Pick a location from the suggestions", path: ["area"] }
    );
}

/** The form works with the Date objects returned by the date pickers. */
export const jobSchema = withJobRules(
  jobFields.extend({
    start_date: z.date().nonoptional("Start date is required"),
    end_date: z.date().nonoptional("End date is required"),
    expires_at: z.date().nonoptional("Deadline is required"),
    image: z.file().optional(),
  }),
  (value) => toDateString(value as Date),
  () => toDateString(new Date())
);

/**
 * The API receives calendar days as text, so a timezone can never shift them,
 * and the image file name instead of the file.
 */
export const jobInputSchema = withJobRules(
  jobFields.extend({
    start_date: z.iso.date("Start date is required"),
    end_date: z.iso.date("End date is required"),
    expires_at: z.iso.date("Deadline is required"),
    image: z.string().max(255).optional(),
  }),
  (value) => value as string,
  () => currentDay()
);

export type JobFormData = z.infer<typeof jobSchema>;

export const JOB_FORM_FIELDS = [
  {
    name: "title" as const,
    label: "Job Title",
    placeholder: "Software Engineer",
    type: "text",
  },
  {
    name: "category" as const,
    label: "Category",
    placeholder: "Development",
    type: "text",
  },
  {
    name: "job_type" as const,
    label: "Job Type",
    options: JOB_TYPES.map((value) => ({
      value,
      label: value.charAt(0).toUpperCase() + value.slice(1),
    })),
    placeholder: "Select job type",
    type: "select",
  },
  {
    name: "short_description" as const,
    label: "Short Description",
    placeholder: "Briefly describe the job...",
    type: "textarea",
  },
  {
    name: "description" as const,
    label: "Description",
    placeholder: "Detailed job description...",
    type: "textarea",
  },
  {
    name: "location_type" as const,
    label: "Location Type",
    options: LOCATION_TYPES.map((value) => ({
      value,
      label: value.charAt(0).toUpperCase() + value.slice(1),
    })),
    placeholder: "Select location type",
    type: "select",
  },
  {
    name: "address" as const,
    label: "Address",
    placeholder: "123 Main St, City, Country",
    type: "text",
  },
  {
    name: "latitude" as const,
    label: "Latitude",
    placeholder: "-37.8136",
    type: "number",
  },
  {
    name: "longitude" as const,
    label: "Longitude",
    placeholder: "144.9631",
    type: "number",
  },
  {
    name: "start_date" as const,
    label: "Start Date",
    placeholder: "Select start date",
    type: "date",
  },
  {
    name: "end_date" as const,
    label: "End Date",
    placeholder: "Select end date",
    type: "date",
  },
  {
    name: "schedule" as const,
    label: "Schedule",
    placeholder: "Select schedule",
    type: "schedule", // Custom component for schedule
  },
  {
    name: "required_skills" as const,
    label: "Required Skills",
    placeholder: "e.g. JavaScript, React, Node.js",
    type: "text",
  },
  {
    name: "experience_level" as const,
    label: "Experience Level",
    options: EXPERIENCE_LEVELS.map((value) => ({
      value,
      label: value.charAt(0).toUpperCase() + value.slice(1),
    })),
    placeholder: "Select experience level",
    type: "select",
  },
  {
    name: "requirements" as const,
    label: "Requirements",
    placeholder: "e.g. Bachelor's degree in Computer Science",
    type: "text",
  },
  {
    name: "preferred_payment_method" as const,
    label: "Preferred Payment Method",
    options: PAYMENT_METHODS.map((value) => ({
      value,
      label: value.charAt(0).toUpperCase() + value.slice(1),
    })),
    placeholder: "Select payment method",
    type: "select",
  },
  {
    name: "workers_needed" as const,
    label: "Workers Needed",
    placeholder: "1",
    type: "number",
  },
  {
    name: "pay_amount" as const,
    label: "Pay Amount",
    placeholder: "100.00",
    type: "number",
  },
  {
    name: "pay_type" as const,
    label: "Pay Type",
    options: PAYMENT_TYPES.map((value) => ({
      value,
      label: value.charAt(0).toUpperCase() + value.slice(1),
    })),
    placeholder: "Select pay type",
    type: "select",
  },
  {
    name: "expires_at" as const,
    label: "Expires At",
    placeholder: "Select expiration date",
    type: "date",
  },
] as const;

export const jobApplicationSchema = z.object({
  coverLetter: z
    .string()
    .min(20, "Cover letter must be at least 20 characters")
    .max(1000, "Cover letter must not exceed 1000 characters"),
});

export type JobApplicationData = z.infer<typeof jobApplicationSchema>;

export const JOB_APPLICATION_FORM_FIELDS = [
  {
    name: "coverLetter" as const,
    label: "Cover Letter",
    placeholder: "Tell the employer why you're interested in this job...",
    type: "textarea",
  },
] as const;
