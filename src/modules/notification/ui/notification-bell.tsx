"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { cn, getTimeAgo } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";

const A_MINUTE = 60_000;

export default function NotificationBell() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const { data: unread = 0 } = useQuery(
    trpc.notification.unreadCount.queryOptions(undefined, {
      refetchInterval: A_MINUTE,
    })
  );
  const list = useInfiniteQuery(
    trpc.notification.list.infiniteQueryOptions(
      {},
      { ...offsetPaging, enabled: open, staleTime: 0 }
    )
  );
  const items = list.data && loadedItems(list.data.pages, (item) => item.id);

  const refresh = () =>
    queryClient.invalidateQueries(trpc.notification.pathFilter());
  const markRead = useMutation(
    trpc.notification.markRead.mutationOptions({ onSuccess: refresh })
  );
  const markAllRead = useMutation(
    trpc.notification.markAllRead.mutationOptions({ onSuccess: refresh })
  );

  const follow = (item: { id: string; link: string; readAt: Date | null }) => {
    if (!item.readAt) markRead.mutate({ id: item.id });
    router.push(item.link);
  };

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) refresh();
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='relative shrink-0'
          aria-label={
            unread ? `Notifications, ${unread} unread` : "Notifications"
          }
        >
          <Bell className='size-5' />
          {unread > 0 && (
            <span className='absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-4 text-white'>
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='end'
        className='max-h-[70vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto'
      >
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        {unread > 0 && (
          <DropdownMenuItem
            className='text-primary focus:text-primary'
            onSelect={(event) => {
              // The list stays open
              event.preventDefault();
              markAllRead.mutate();
            }}
          >
            Mark all as read
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        {!items ? (
          <p className='p-4 text-center text-sm text-muted-foreground'>
            {list.error ? "Could not load notifications." : "Loading..."}
          </p>
        ) : items.length === 0 ? (
          <p className='p-4 text-center text-sm text-muted-foreground'>
            Nothing here yet.
          </p>
        ) : (
          items.map((item) => (
            <DropdownMenuItem
              key={item.id}
              onSelect={() => follow(item)}
              className={cn(
                "flex flex-col items-start gap-1 whitespace-normal",
                !item.readAt &&
                  "rounded-l-none border-l-2 border-primary bg-accent/60"
              )}
            >
              <span className='font-medium break-words'>{item.title}</span>
              <span className='text-xs text-muted-foreground break-words'>
                {item.body}
              </span>
              <span className='text-[11px] text-muted-foreground'>
                {getTimeAgo(item.createdAt)}
              </span>
            </DropdownMenuItem>
          ))
        )}
        {list.hasNextPage && (
          <DropdownMenuItem
            className='justify-center text-primary focus:text-primary'
            disabled={list.isFetchingNextPage}
            onSelect={(event) => {
              // The list stays open
              event.preventDefault();
              list.fetchNextPage();
            }}
          >
            {list.isFetchingNextPage ? "Loading..." : "Load More"}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
