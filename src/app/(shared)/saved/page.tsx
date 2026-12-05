import { unlisted } from "@/lib/page-metadata";
import { PageSkeleton } from "@/components/page-skeletons";
import { offsetPaging } from "@/lib/paging";
import { requireSession } from "@/lib/session";
import SavedJobsView from "@/modules/job/ui/views/saved-jobs-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export const metadata = unlisted("Saved jobs");

export default async function Page() {
  await requireSession();

  void getQueryClient().prefetchInfiniteQuery(
    trpc.job.getSaved.infiniteQueryOptions({}, offsetPaging)
  );

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <SavedJobsView />
      </Suspense>
    </HydrateClient>
  );
}
