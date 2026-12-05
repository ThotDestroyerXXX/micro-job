"use client";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/user-avatar";
import { formatDateShort } from "@/lib/utils";
import VerifyEmailButton from "@/modules/profile/ui/components/verify-email-button";
import { useTRPC } from "@/trpc/client";
import Composer from "../composer";
import ContactButtons from "../contact-buttons";
import MessageBubble from "../message-bubble";

// How often an open conversation looks for new messages
const EVERY = 4000;
// Closer to the end than this counts as following the conversation
const NEAR_END = 80;

export default function ThreadView({
  applicationId,
  isVerified,
}: Readonly<{ applicationId: string; isVerified: boolean }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  /** The oldest message asked for, once earlier ones have been wanted */
  const [since, setSince] = useState<string>();
  // What is on screen stays while the longer conversation loads
  const shownSince = useDeferredValue(since);
  const { data } = useSuspenseQuery(
    trpc.chat.conversation.queryOptions(
      shownSince ? { applicationId, since: shownSince } : { applicationId },
      { refetchInterval: EVERY, staleTime: 0 }
    )
  );
  const list = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const newest = data.messages.at(-1)?.id;
  const toEnd = useCallback(
    () => list.current?.scrollTo({ top: list.current.scrollHeight }),
    []
  );
  // A photo that arrives late must not pull someone away from what they read
  const keepAtEnd = useCallback(() => {
    if (following.current) toEnd();
  }, [toEnd]);

  useEffect(() => {
    toEnd();
    // Opening the conversation read it, so the counts and the list are out of
    // date
    queryClient.invalidateQueries(trpc.chat.unreadCount.queryFilter());
    queryClient.invalidateQueries(trpc.chat.conversations.queryFilter());
    queryClient.invalidateQueries(trpc.notification.pathFilter());
  }, [newest, queryClient, trpc, toEnd]);

  const { other, state, job, role, earlier } = data;
  const managePage =
    role === "worker" ? "/applications" : `/job/manage-applications/${job.id}`;

  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <header className='space-y-3 border-b p-3'>
        <div className='flex items-center gap-3'>
          <Button
            asChild
            variant='ghost'
            size='icon'
            className='shrink-0 lg:hidden'
          >
            <Link href='/messages' aria-label='All messages'>
              <ArrowLeft />
            </Link>
          </Button>
          <UserAvatar image={other.image} alt='' />
          <div className='min-w-0 flex-1'>
            {/* Each link shortens itself, which leaves its focus outline whole */}
            <h1 className='flex text-lg leading-tight font-semibold'>
              <Link
                href={`/users/${other.id}`}
                className='truncate hover:underline'
              >
                {other.name}
              </Link>
            </h1>
            <p className='flex gap-1 text-xs text-muted-foreground'>
              <Link href={`/job/${job.id}`} className='truncate hover:underline'>
                {job.title}
              </Link>
              <span aria-hidden>·</span>
              <Link href={managePage} className='shrink-0 text-primary underline'>
                {role === "worker" ? "My application" : "Applicants"}
              </Link>
            </p>
          </div>
        </div>
        <ContactButtons contact={data.contact} />
      </header>

      <div
        ref={list}
        role='log'
        aria-label='Messages'
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          following.current =
            scrollHeight - scrollTop - clientHeight < NEAR_END;
        }}
        className='min-h-0 flex-1 space-y-3 overflow-y-auto p-3'
      >
        {earlier && (
          <div className='text-center'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              disabled={since !== shownSince}
              onClick={() => {
                following.current = false;
                setSince(earlier);
              }}
            >
              {since === shownSince ? "Load earlier messages" : "Loading..."}
            </Button>
          </div>
        )}
        {data.messages.length === 0 && (
          <p className='py-8 text-center text-sm text-muted-foreground'>
            No messages yet.
          </p>
        )}
        {data.messages.map((item) => (
          <MessageBubble
            key={item.id}
            message={item}
            author={other.name}
            onPhotoLoad={keepAtEnd}
          />
        ))}
      </div>

      <div className='space-y-2 border-t p-3'>
        {data.blockedByMe && (
          <p className='text-center text-xs text-muted-foreground'>
            You blocked this member.
          </p>
        )}
        {state.canWrite && state.closesAt && (
          <p className='text-center text-xs text-muted-foreground'>
            This chat becomes read-only on {formatDateShort(state.closesAt)}.
          </p>
        )}
        {!state.canWrite ? (
          <p
            role='note'
            className='rounded-md bg-muted p-3 text-center text-sm text-muted-foreground'
          >
            {state.deleted
              ? "The other account was deleted, so this chat is read-only."
              : state.suspended
                ? "The other account has been suspended, so this chat is read-only."
                : "This chat is closed and can only be read."}
          </p>
        ) : !isVerified ? (
          <VerifyEmailButton
            label='Verify your email to write'
            className='w-full'
          />
        ) : (
          <Composer applicationId={applicationId} />
        )}
      </div>
    </div>
  );
}
