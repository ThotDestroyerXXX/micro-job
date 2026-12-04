import { requireSession } from "@/lib/session";
import ProfileView from "@/modules/profile/ui/views/profile-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export default async function Page() {
  const { user } = await requireSession();

  void getQueryClient().prefetchQuery(
    trpc.profile.getUserAvailability.queryOptions()
  );

  return (
    <HydrateClient>
      <ProfileView user={user} />
    </HydrateClient>
  );
}
