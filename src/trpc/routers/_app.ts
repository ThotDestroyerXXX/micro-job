import { applicationRouter } from "@/modules/application/server/procedure";
import { jobRouter } from "@/modules/job/server/procedure";
import { createTRPCRouter } from "../init";
import { profileRouter } from "@/modules/profile/server/procedure";
import { dashboardRouter } from "@/modules/dashboard/server/procedure";
import { notificationRouter } from "@/modules/notification/server/procedure";
import { photoRouter } from "@/modules/photo/server/procedure";
import { locationRouter } from "@/modules/location/server/procedure";

export const appRouter = createTRPCRouter({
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
