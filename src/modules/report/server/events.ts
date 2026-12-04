/** The wording of the notifications about reports. */
import type { ReportReason, ReportTarget } from "@/db/enums";
import type { NotificationEvent } from "@/modules/notification/server/notify";

const NOUNS: Record<ReportTarget, string> = {
  job: "a job",
  user: "a member",
  message: "a message",
  review: "a review",
};

export const reportFiled = (
  adminId: string,
  reportId: string,
  targetType: ReportTarget,
  reason: ReportReason
): NotificationEvent => ({
  userId: adminId,
  type: "report_filed",
  title: `New report about ${NOUNS[targetType]}`,
  body: `Reason: ${reason}. Open the moderation page to read it.`,
  link: `/admin?report=${reportId}`,
});

/** The reporter learns the outcome, never the moderator's note. */
export const reportClosed = (
  reporterId: string,
  targetType: ReportTarget,
  status: "resolved" | "dismissed"
): NotificationEvent => ({
  userId: reporterId,
  type: "report_closed",
  title: "Your report was reviewed",
  body: `A moderator looked at your report about ${NOUNS[targetType]} ${
    status === "resolved"
      ? "and took action."
      : "and decided to take no action."
  }`,
  link: "/dashboard",
});
