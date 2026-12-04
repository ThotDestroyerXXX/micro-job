import { requireSession } from "@/lib/session";
import ProfileView from "@/modules/profile/ui/views/profile-view";
import { HydrateClient, trpc } from "@/trpc/server";

export default async function Page() {
  const { user } = await requireSession();

  void trpc.profile.getUserAvailability.prefetch();

  return (
    <HydrateClient>
      <ProfileView user={user} />
    </HydrateClient>
  );
}
