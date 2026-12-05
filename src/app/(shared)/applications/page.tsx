import { unlisted } from "@/lib/page-metadata";
import { PageSkeleton } from "@/components/page-skeletons";
import { offsetPaging } from "@/lib/paging";
import { requireSession } from "@/lib/session";
import { APPLICATION_TAB_IDS } from "@/modules/application/config/lists";
import ApplicationsView from "@/modules/application/ui/views/applications-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export const metadata = unlisted("My applications");

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<{ tab?: string | string[] }> }>) {
  await requireSession();
  // Links may open a particular tab; anything else shows all
  const asked = (await searchParams).tab;
  const tab = APPLICATION_TAB_IDS.find((id) => id === asked) ?? "all";

  void getQueryClient().prefetchInfiniteQuery(
    trpc.application.mine.infiniteQueryOptions({ tab }, offsetPaging)
  );

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <ApplicationsView key={tab} initialTab={tab} />
      </Suspense>
    </HydrateClient>
  );
}
