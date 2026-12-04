import { requireSession } from "@/lib/session";
import ProfileView from "@/modules/profile/ui/views/profile-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export default async function Page() {
  const { user } = await requireSession();

  const reputation = await getQueryClient().fetchQuery(
    trpc.application.reputation.queryOptions()
  );
  void getQueryClient().prefetchQuery(
    trpc.profile.getUserAvailability.queryOptions()
  );

  return (
    <HydrateClient>
      <ProfileView user={user} reputation={reputation} />
    </HydrateClient>
  );
}
