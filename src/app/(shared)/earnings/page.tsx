import { unlisted } from "@/lib/page-metadata";
import { PageSkeleton } from "@/components/page-skeletons";
import { requireSession } from "@/lib/session";
import EarningsView from "@/modules/application/ui/views/earnings-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export const metadata = unlisted("Earnings");

export default async function Page() {
  await requireSession();

  void getQueryClient().prefetchQuery(trpc.application.earnings.queryOptions());

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <EarningsView />
      </Suspense>
    </HydrateClient>
  );
}
