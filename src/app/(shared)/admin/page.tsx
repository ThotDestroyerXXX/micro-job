import { unlisted } from "@/lib/page-metadata";
import { requireSession } from "@/lib/session";
import AdminView from "@/modules/admin/ui/admin-view";
import { ADMIN_TABS } from "@/modules/admin/ui/tabs";
import { HydrateClient } from "@/trpc/server";
import { notFound } from "next/navigation";

export const metadata = unlisted("Moderation");

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<{ tab?: string }> }>) {
  const { user } = await requireSession();
  // To everyone else there is no such page
  if (user.role !== "admin") notFound();
  const { tab } = await searchParams;

  return (
    <HydrateClient>
      <AdminView
        // A notification can ask for another tab while the page is open
        key={tab}
        initialTab={ADMIN_TABS.find((name) => name === tab) ?? "reports"}
      />
    </HydrateClient>
  );
}
