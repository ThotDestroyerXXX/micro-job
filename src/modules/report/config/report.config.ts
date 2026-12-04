import { z } from "zod";
import { Party, REPORT_REASONS, REPORT_TARGETS } from "@/db/enums";

export const reportSchema = z.object({
  targetType: z.enum(REPORT_TARGETS),
  targetId: z.string().min(1).max(100),
  reason: z.enum(REPORT_REASONS, "Choose a reason"),
  details: z
    .string()
    .trim()
    .min(10, "Please describe the problem in at least 10 characters")
    .max(1000, "The description can be at most 1000 characters"),
});
export type ReportInput = z.infer<typeof reportSchema>;

/** A review is one side's half of an application. */
export const reviewId = (applicationId: string, author: Party) =>
  `${applicationId}:${author}`;

export function parseReviewId(targetId: string) {
  const [applicationId, author, rest] = targetId.split(":");
  if (!applicationId || rest !== undefined) return null;
  if (author !== "worker" && author !== "employer") return null;
  return { applicationId, author: author as Party };
}
