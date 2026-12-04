import { requireSession } from "@/lib/session";
import AdminView from "@/modules/admin/ui/admin-view";
import { HydrateClient } from "@/trpc/server";
import { notFound } from "next/navigation";

export default async function Page() {
  const { user } = await requireSession();
  // To everyone else there is no such page
  if (user.role !== "admin") notFound();

  return (
    <HydrateClient>
      <AdminView />
    </HydrateClient>
  );
}
