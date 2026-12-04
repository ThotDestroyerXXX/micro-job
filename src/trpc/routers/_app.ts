import { accountRouter } from "@/modules/account/server/procedure";
import { adminRouter } from "@/modules/admin/server/procedure";
import { appealRouter } from "@/modules/appeal/server/procedure";
import { blockRouter } from "@/modules/block/server/procedure";
import { chatRouter } from "@/modules/chat/server/procedure";
import { reportRouter } from "@/modules/report/server/procedure";
import { userRouter } from "@/modules/user/server/procedure";
import { applicationRouter } from "@/modules/application/server/procedure";
import { jobRouter } from "@/modules/job/server/procedure";
import { createTRPCRouter } from "../init";
import { profileRouter } from "@/modules/profile/server/procedure";
import { dashboardRouter } from "@/modules/dashboard/server/procedure";
import { notificationRouter } from "@/modules/notification/server/procedure";
import { photoRouter } from "@/modules/photo/server/procedure";
import { locationRouter } from "@/modules/location/server/procedure";

export const appRouter = createTRPCRouter({
  account: accountRouter,
  admin: adminRouter,
  appeal: appealRouter,
  block: blockRouter,
  chat: chatRouter,
  report: reportRouter,
  user: userRouter,
  application: applicationRouter,
  profile: profileRouter,
  job: jobRouter,
  dashboard: dashboardRouter,
  location: locationRouter,
  notification: notificationRouter,
  photo: photoRouter,
});
// export type definition of API
export type AppRouter = typeof appRouter;
