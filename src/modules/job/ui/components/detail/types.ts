import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/trpc/routers/_app";

/** Everything the job page is told about one job. */
export type JobPageData = inferRouterOutputs<AppRouter>["job"]["getOne"];
