import { unlisted } from "@/lib/page-metadata";
import { PageSkeleton } from "@/components/page-skeletons";
import { offsetPaging } from "@/lib/paging";
import { requireSession } from "@/lib/session";
import ApplicationsView from "@/modules/application/ui/views/applications-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export const metadata = unlisted("My applications");

export default async function Page() {
  await requireSession();

  void getQueryClient().prefetchInfiniteQuery(
    trpc.application.mine.infiniteQueryOptions({ tab: "all" }, offsetPaging)
  );

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <ApplicationsView />
      </Suspense>
    </HydrateClient>
  );
}
