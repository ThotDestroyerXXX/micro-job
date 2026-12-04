import { PageSkeleton } from "@/components/page-skeletons";
import { requireSession } from "@/lib/session";
import SavedJobsView from "@/modules/job/ui/views/saved-jobs-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export default async function Page() {
  await requireSession();

  void getQueryClient().prefetchQuery(trpc.job.getSaved.queryOptions());

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <SavedJobsView />
      </Suspense>
    </HydrateClient>
  );
}
