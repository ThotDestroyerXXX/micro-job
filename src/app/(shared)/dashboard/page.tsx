import { requireSession } from "@/lib/session";
import DashboardView from "@/modules/dashboard/ui/views/dashboard-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export default async function Page() {
  const { user } = await requireSession();

  void getQueryClient().prefetchQuery(
    trpc.dashboard.getDashboardData.queryOptions()
  );

  return (
    <HydrateClient>
      <DashboardView user={user} />
    </HydrateClient>
  );
}
