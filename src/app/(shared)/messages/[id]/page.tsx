import { unlisted } from "@/lib/page-metadata";
import { requireSession } from "@/lib/session";
import ThreadView from "@/modules/chat/ui/views/thread-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { TRPCError } from "@trpc/server";
import { notFound } from "next/navigation";

export const metadata = unlisted("Conversation");

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const { user } = await requireSession();

  try {
    await getQueryClient().fetchQuery(
      trpc.chat.conversation.queryOptions({ applicationId: id })
    );
  } catch (error) {
    // Someone else's conversation looks the same as none
    if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  return (
    <HydrateClient>
      <ThreadView
        key={id}
        applicationId={id}
        isVerified={user.emailVerified}
      />
    </HydrateClient>
  );
}
