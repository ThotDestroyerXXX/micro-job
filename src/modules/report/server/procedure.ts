import { createTRPCRouter, verifiedProcedure } from "@/trpc/init";
import { reportSchema } from "../config/report.config";
import { fileReport } from "./report";

export const reportRouter = createTRPCRouter({
  create: verifiedProcedure
    .input(reportSchema)
    .mutation(async ({ input, ctx }) => {
      await fileReport(input, ctx.userId, ctx.userRole);
      return { message: "Thank you. A moderator will look at your report." };
    }),
});
