import { requireSession } from "@/lib/session";
import { getDistanceUnit } from "@/modules/location/server/unit";
import DashboardView from "@/modules/dashboard/ui/views/dashboard-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export default async function Page() {
  const { user } = await requireSession();

  const reputation = await getQueryClient().fetchQuery(
    trpc.application.reputation.queryOptions()
  );
  void getQueryClient().prefetchQuery(
    trpc.dashboard.getDashboardData.queryOptions()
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
