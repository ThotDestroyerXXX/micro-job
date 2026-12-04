"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import UserAvatar from "@/components/user-avatar";
import { cn, getTimeAgo } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";

export default function ConversationsView() {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.chat.conversations.queryOptions(undefined, {
      refetchInterval: 15_000,
    })
  );

  return (
    <div className='min-h-screen max-w-3xl mx-auto p-4 sm:p-6'>
      <h1 className='text-3xl font-bold text-gray-900 mb-6'>Messages</h1>
      {data.length === 0 ? (
        <Card className='p-12 text-center border-0 shadow-lg bg-white items-center'>
          <MessageCircle className='h-12 w-12 text-gray-300' />
          <p className='text-gray-600'>
            No conversations yet. You can write to each other once an
            application is sent.
          </p>
          <Button asChild>
            <Link href='/applications'>My applications</Link>
          </Button>
        </Card>
      ) : (
        <ul className='divide-y overflow-hidden rounded-xl bg-white shadow'>
          {data.map((item) => (
            <li key={item.applicationId}>
              <Link
                href={`/messages/${item.applicationId}`}
                className={cn(
                  "flex items-center gap-3 p-4 hover:bg-gray-50",
                  item.unread > 0 && "bg-blue-50"
                )}
              >
                <UserAvatar image={item.other.image} alt='' />
                <div className='min-w-0 flex-1'>
                  <div className='flex justify-between gap-3'>
                    <span className='truncate font-semibold'>
                      {item.other.name}
                    </span>
                    <span className='shrink-0 text-xs text-gray-500'>
                      {getTimeAgo(item.sentAt)}
                    </span>
                  </div>
                  <p className='truncate text-xs text-gray-500'>
                    {item.jobTitle}
                  </p>
                  <p className='truncate text-sm text-gray-700'>
                    {item.mine && "You: "}
                    {item.preview}
                  </p>
                </div>
                {item.unread > 0 && (
                  <span
                    aria-label={`${item.unread} unread`}
                    className='shrink-0 rounded-full bg-blue-600 px-2 text-xs font-semibold leading-5 text-white'
                  >
                    {item.unread}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
