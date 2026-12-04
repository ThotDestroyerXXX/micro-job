import { z } from "zod";

export const applicationIdSchema = z.object({
  applicationId: z.string().min(1).max(100),
});

export const reasonSchema = z
  .string()
  .trim()
  .min(10, "Please give a reason of at least 10 characters")
  .max(500, "The reason can be at most 500 characters");

export const completionSchema = z.object({
  /** For hourly jobs */
  hours: z.number().positive().max(1000).optional(),
  /** For every other kind of pay; the posted amount unless changed */
  amount: z.number().min(0).max(99_999_999).optional(),
});
export type CompletionInput = z.infer<typeof completionSchema>;

export const reviewSchema = z.object({
  rating: z
    .number({ error: "Choose a rating" })
    .int()
    .min(1, "Choose a rating")
    .max(5),
  text: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters")
    .max(1000, "The review can be at most 1000 characters"),
});
export type ReviewInput = z.infer<typeof reviewSchema>;
