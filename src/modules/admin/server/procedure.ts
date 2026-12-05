import { z } from "zod";
import { REPORT_STATUSES } from "@/db/enums";
import { cursorSchema, pageSchema } from "@/lib/paging";
import { adminProcedure, createTRPCRouter } from "@/trpc/init";
import {
  banUser,
  closeReport,
  decideAppeal,
  hideJob,
  removeReview,
  restoreJob,
  unbanUser,
} from "./moderation";
import {
  getModeration,
  listAppeals,
  listJobs,
  listLog,
  listMembers,
  listReports,
} from "./queries";

const id = z.string().min(1).max(100);
/** Every action needs a written reason, kept in the log. */
const note = z
  .string()
  .trim()
  .min(5, "Write at least 5 characters")
  .max(500, "At most 500 characters");

const list = z.object({
  q: z.string().trim().max(100).default(""),
  filter: z.enum(["all", "flagged"]).default("all"),
  cursor: cursorSchema,
});

export const adminRouter = createTRPCRouter({
  reports: adminProcedure
    .input(z.object({ status: z.enum(REPORT_STATUSES), cursor: cursorSchema }))
    .query(({ input }) => listReports(input)),

  log: adminProcedure.input(pageSchema).query(({ input }) => listLog(input)),

  moderation: adminProcedure.query(() => getModeration()),

  appeals: adminProcedure
    .input(
      z.object({ status: z.enum(["open", "decided"]), cursor: cursorSchema })
    )
    .query(({ input }) => listAppeals(input)),

  members: adminProcedure.input(list).query(({ input }) => listMembers(input)),

  jobs: adminProcedure.input(list).query(({ input }) => listJobs(input)),

  decideAppeal: adminProcedure
    .input(
      z.object({
        appealId: id,
        decision: z.enum(["lifted", "upheld"]),
        note,
      })
    )
    .mutation(async ({ input, ctx }) => {
      await decideAppeal(
        ctx.userId,
        input.appealId,
        input.decision,
        input.note
      );
      return {
        message:
          input.decision === "lifted" ? "Suspension lifted" : "Appeal declined",
      };
    }),

  closeReport: adminProcedure
    .input(
      z.object({
        reportId: id,
        status: z.enum(["resolved", "dismissed"]),
        note,
      })
    )
    .mutation(async ({ input, ctx }) => {
      await closeReport(ctx.userId, input.reportId, input.status, input.note);
      return { message: `Report ${input.status}` };
    }),

  hideJob: adminProcedure
    .input(z.object({ jobId: id, note }))
    .mutation(async ({ input, ctx }) => {
      await hideJob(ctx.userId, input.jobId, input.note);
      return { message: "Job hidden" };
    }),

  restoreJob: adminProcedure
    .input(z.object({ jobId: id, note }))
    .mutation(async ({ input, ctx }) => {
      await restoreJob(ctx.userId, input.jobId, input.note);
      return { message: "Job restored" };
    }),

  banUser: adminProcedure
    .input(z.object({ userId: id, note }))
    .mutation(async ({ input, ctx }) => {
      await banUser(ctx.userId, input.userId, input.note);
      return { message: "Account suspended" };
    }),

  unbanUser: adminProcedure
    .input(z.object({ userId: id, note }))
    .mutation(async ({ input, ctx }) => {
      await unbanUser(ctx.userId, input.userId, input.note);
      return { message: "Suspension lifted" };
    }),

  removeReview: adminProcedure
    .input(
      z.object({
        applicationId: id,
        author: z.enum(["worker", "employer"]),
        note,
      })
    )
    .mutation(async ({ input, ctx }) => {
      await removeReview(
        ctx.userId,
        input.applicationId,
        input.author,
        input.note
      );
      return { message: "Review removed" };
    }),
});
