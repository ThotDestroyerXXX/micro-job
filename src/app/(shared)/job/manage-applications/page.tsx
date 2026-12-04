import { PageSkeleton } from "@/components/page-skeletons";
import { requireSession } from "@/lib/session";
import ManageApplicationView from "@/modules/job/ui/views/manage-application-view";
import { HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export default async function Page() {
  await requireSession();

  void trpc.job.getOwnJobs.prefetch();

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <ManageApplicationView />
      </Suspense>
    </HydrateClient>
  );
}
