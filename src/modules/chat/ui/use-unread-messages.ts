import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/trpc/client";

const EVERY = 30_000;

/** How many messages wait to be read. Looked up now and then, not constantly. */
export function useUnreadMessages(enabled: boolean) {
  const trpc = useTRPC();
  const { data = 0 } = useQuery(
    trpc.chat.unreadCount.queryOptions(undefined, {
      enabled,
      refetchInterval: EVERY,
    })
  );
  return data;
}
