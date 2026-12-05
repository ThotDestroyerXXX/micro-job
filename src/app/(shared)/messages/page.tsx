import { unlisted } from "@/lib/page-metadata";
import { PageSkeleton } from "@/components/page-skeletons";
import { requireSession } from "@/lib/session";
import ConversationsView from "@/modules/chat/ui/views/conversations-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { Suspense } from "react";

export const metadata = unlisted("Messages");

export default async function Page() {
  await requireSession();

  void getQueryClient().prefetchQuery(trpc.chat.conversations.queryOptions());

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <ConversationsView />
      </Suspense>
    </HydrateClient>
  );
}
