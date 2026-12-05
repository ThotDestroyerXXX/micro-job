import { unlisted } from "@/lib/page-metadata";
import { PageSkeleton } from "@/components/page-skeletons";
import { requireSession } from "@/lib/session";
import ManageApplicationView from "@/modules/job/ui/views/manage-application-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export const metadata = unlisted("My jobs");

export default async function Page() {
  await requireSession();

  void getQueryClient().prefetchQuery(trpc.job.getOwnJobs.queryOptions());

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <ManageApplicationView />
      </Suspense>
    </HydrateClient>
  );
}
