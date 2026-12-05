import { unlisted } from "@/lib/page-metadata";
import { requireSession } from "@/lib/session";
import DeletedAccount from "@/modules/user/ui/deleted-account";
import MemberProfileView from "@/modules/user/ui/profile-view";
import { isDeletedAccount } from "@/modules/user/server/profile";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { TRPCError } from "@trpc/server";
import { notFound } from "next/navigation";

export const metadata = unlisted("Member profile");

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  await requireSession();
  if (await isDeletedAccount(id)) return <DeletedAccount />;

  try {
    await getQueryClient().fetchQuery(
      trpc.user.profile.queryOptions({ userId: id })
    );
  } catch (error) {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  return (
    <HydrateClient>
      <MemberProfileView userId={id} />
    </HydrateClient>
  );
}
