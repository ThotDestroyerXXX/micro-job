import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/trpc/routers/_app";

/** A job of the viewer's own, with those who applied to it. */
export type OwnJobData = inferRouterOutputs<AppRouter>["job"]["getOwnJob"];
export type Applying = OwnJobData["applications"][number];
