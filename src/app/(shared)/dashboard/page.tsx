import { unlisted } from "@/lib/page-metadata";
import { offsetPaging } from "@/lib/paging";
import { requireSession } from "@/lib/session";
import { getDistanceUnit } from "@/modules/location/server/unit";
import DashboardView from "@/modules/dashboard/ui/views/dashboard-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export const metadata = unlisted("Dashboard");

export default async function Page() {
  const { user } = await requireSession();

  const reputation = await getQueryClient().fetchQuery(
    trpc.application.reputation.queryOptions()
  );
  const queryClient = getQueryClient();
  void queryClient.prefetchQuery(
    trpc.dashboard.getDashboardData.queryOptions()
  );
  void queryClient.prefetchInfiniteQuery(
    trpc.dashboard.recentActivity.infiniteQueryOptions({}, offsetPaging)
  );
  void queryClient.prefetchInfiniteQuery(
    trpc.dashboard.upcoming.infiniteQueryOptions({}, offsetPaging)
  );

  return (
    <HydrateClient>
      <DashboardView
        user={user}
        reputation={reputation}
        unit={await getDistanceUnit()}
      />
    </HydrateClient>
  );
}
