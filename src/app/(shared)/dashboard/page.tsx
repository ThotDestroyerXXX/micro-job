import { unlisted } from "@/lib/page-metadata";
import {
  calculateProfileCompletion,
  getMissingProfileFields,
} from "@/lib/profile-completion";
import { requireSession } from "@/lib/session";
import { getDistanceUnit } from "@/modules/location/server/unit";
import DashboardView from "@/modules/dashboard/ui/views/dashboard-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export const metadata = unlisted("Dashboard");

export default async function Page() {
  const { user } = await requireSession();
  const queryClient = getQueryClient();

  // First, because it completes overdue work before the lists below read it
  await queryClient.fetchQuery(trpc.application.reputation.queryOptions());
  // The layout depends on whether the member is new
  await queryClient.fetchQuery(trpc.dashboard.getDashboardData.queryOptions());
  void queryClient.prefetchQuery(trpc.dashboard.needsAction.queryOptions());
  void queryClient.prefetchQuery(trpc.dashboard.upcoming.queryOptions());
  void queryClient.prefetchQuery(trpc.dashboard.recentActivity.queryOptions());
  void queryClient.prefetchQuery(trpc.dashboard.postedJobs.queryOptions());
  void queryClient.prefetchQuery(trpc.application.earnings.queryOptions());

  return (
    <HydrateClient>
      <DashboardView
        profile={{
          name: user.name,
          image: user.image ?? null,
          completion: calculateProfileCompletion(user),
          missing: getMissingProfileFields(user),
        }}
        unit={await getDistanceUnit()}
      />
    </HydrateClient>
  );
}
