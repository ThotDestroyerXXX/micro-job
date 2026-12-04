import { requireSession } from "@/lib/session";
import DashboardView from "@/modules/dashboard/ui/views/dashboard-view";
import { HydrateClient, trpc } from "@/trpc/server";

export default async function Page() {
  const { user } = await requireSession();

  void trpc.dashboard.getDashboardData.prefetch();

  return (
    <HydrateClient>
      <DashboardView user={user} />
    </HydrateClient>
  );
}
