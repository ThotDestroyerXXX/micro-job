"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
} from "@/components/ui/empty";
import UserAvatar from "@/components/user-avatar";
import { cn, getTimeAgo } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";

// How often the list looks for new messages
const EVERY = 15_000;

export default function ConversationsView({
  openId,
  watching,
}: Readonly<{
  /** The conversation shown beside the list */
  openId: string | null;
  watching: boolean;
}>) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.chat.conversations.queryOptions(undefined, {
      refetchInterval: watching ? EVERY : false,
    })
  );
  // Beside a conversation, the page's title is the other person's name
  const Title = openId ? "h2" : "h1";

  return (
    <>
      <Title className='border-b px-4 py-3 text-lg font-semibold'>
        Messages
      </Title>
      {data.length === 0 ? (
        <Empty>
          <EmptyDescription>
            No conversations yet. You can write to each other once an
            application is sent.
          </EmptyDescription>
          <EmptyContent>
            <Button asChild>
              <Link href='/applications'>My applications</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <ul
          aria-label='Conversations'
          className='min-h-0 flex-1 divide-y overflow-y-auto'
        >
          {data.map((item) => {
            const current = item.applicationId === openId;
            const unread = current ? 0 : item.unread;
            return (
              <li key={item.applicationId}>
                <Link
                  href={`/messages/${item.applicationId}`}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    current && "bg-accent hover:bg-accent"
                  )}
                >
                  <UserAvatar image={item.other.image} alt='' />
                  <div className='min-w-0 flex-1 text-sm'>
                    <div className='flex justify-between gap-3'>
                      <span className='truncate font-semibold'>
                        {item.other.name}
                      </span>
                      <span className='shrink-0 text-xs text-muted-foreground'>
                        {getTimeAgo(item.sentAt)}
                      </span>
                    </div>
                    <p className='truncate text-xs text-muted-foreground'>
                      {item.jobTitle}
                    </p>
                    <p
                      className={cn(
                        "truncate",
                        unread > 0 ? "font-semibold" : "text-muted-foreground"
                      )}
                    >
                      {item.mine && "You: "}
                      {item.preview}
                    </p>
                  </div>
                  {unread > 0 && (
                    <span
                      aria-label={`${unread} unread`}
                      className='shrink-0 rounded-full bg-primary px-2 text-xs leading-5 font-semibold text-primary-foreground'
                    >
                      {unread}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
