import { requireSession } from "@/lib/session";
import MessagesPanes from "@/modules/chat/ui/views/messages-panes";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export default async function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireSession();

  void getQueryClient().prefetchQuery(trpc.chat.conversations.queryOptions());

  return (
    <HydrateClient>
      <MessagesPanes>{children}</MessagesPanes>
    </HydrateClient>
  );
}
