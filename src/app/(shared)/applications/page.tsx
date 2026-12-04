import { PageSkeleton } from "@/components/page-skeletons";
import { requireSession } from "@/lib/session";
import ApplicationsView from "@/modules/application/ui/views/applications-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export default async function Page() {
  await requireSession();

  void getQueryClient().prefetchQuery(trpc.application.mine.queryOptions());

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <ApplicationsView />
      </Suspense>
    </HydrateClient>
  );
}
