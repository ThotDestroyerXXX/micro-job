"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { ArrowLeft, Flag, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import UserAvatar from "@/components/user-avatar";
import { cn, formatDateShort, getTimeAgo } from "@/lib/utils";
import VerifyEmailButton from "@/modules/profile/ui/components/verify-email-button";
import ReportDialog from "@/modules/report/ui/report-dialog";
import { useTRPC } from "@/trpc/client";
import { MESSAGE_LIMIT } from "../../config/chat.config";
import ContactButtons from "../contact-buttons";

// How often an open conversation looks for new messages
const EVERY = 4000;

export default function ThreadView({
  applicationId,
  isVerified,
}: Readonly<{ applicationId: string; isVerified: boolean }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(
    trpc.chat.conversation.queryOptions(
      { applicationId },
      { refetchInterval: EVERY, staleTime: 0 }
    )
  );
  const [draft, setDraft] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const newest = data.messages.at(-1)?.id;

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
    // Opening the conversation read it, so the counts are out of date
    queryClient.invalidateQueries(trpc.chat.unreadCount.queryFilter());
    queryClient.invalidateQueries(trpc.notification.pathFilter());
  }, [newest, queryClient, trpc]);

  const send = useMutation(
    trpc.chat.send.mutationOptions({
      onSuccess: async () => {
        setDraft("");
        await queryClient.invalidateQueries(trpc.chat.pathFilter());
      },
      onError: async (error) => {
        toast.error(error.message);
        await queryClient.invalidateQueries(trpc.chat.pathFilter());
      },
    })
  );

  const submit = () => {
    const body = draft.trim();
    if (body && !send.isPending) send.mutate({ applicationId, body });
  };

  const { other, state, job, role } = data;
  const managePage =
    role === "worker" ? "/applications" : `/job/manage-applications/${job.id}`;

  return (
    <div className='max-w-3xl mx-auto flex h-[calc(100dvh-10rem)] sm:h-[calc(100dvh-5rem)] flex-col gap-3 p-3 sm:p-6'>
      <header className='space-y-3 rounded-xl bg-white p-3 shadow'>
        <div className='flex items-center gap-3'>
          <Button asChild variant='ghost' size='icon' className='shrink-0'>
            <Link href='/messages' aria-label='All messages'>
              <ArrowLeft />
            </Link>
          </Button>
          <UserAvatar image={other.image} alt='' />
          <div className='min-w-0 flex-1'>
            <h1 className='truncate text-lg font-semibold leading-tight'>
              <Link href={`/users/${other.id}`} className='hover:underline'>
                {other.name}
              </Link>
            </h1>
            <p className='truncate text-xs text-gray-500'>
              <Link href={`/job/${job.id}`} className='hover:underline'>
                {job.title}
              </Link>
              {" · "}
              <Link href={managePage} className='text-blue-600'>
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
        className='min-h-0 flex-1 space-y-2 overflow-y-auto rounded-xl bg-white p-3 shadow'
      >
        {data.messages.length === 0 && (
          <p className='py-8 text-center text-sm text-gray-500'>
            No messages yet.
          </p>
        )}
        {data.messages.map((item) => (
          <div
            key={item.id}
            className={cn("flex items-end gap-1", item.mine && "justify-end")}
          >
            <div
              className={cn(
                "max-w-[80%] rounded-2xl px-3 py-2 text-sm",
                item.mine ? "bg-blue-600 text-white" : "bg-gray-100"
              )}
            >
              <p className='whitespace-pre-wrap break-words'>{item.body}</p>
              <p
                className={cn(
                  "mt-1 text-[11px]",
                  item.mine ? "text-blue-100" : "text-gray-500"
                )}
              >
                {getTimeAgo(item.sentAt)}
                {item.mine && item.seen && " · Seen"}
              </p>
            </div>
            {!item.mine && (
              <ReportDialog
                targetType='message'
                targetId={item.id}
                trigger={
                  <button
                    type='button'
                    aria-label='Report message'
                    className='cursor-pointer p-1 text-gray-300 hover:text-red-600'
                  >
                    <Flag className='h-3.5 w-3.5' />
                  </button>
                }
              />
            )}
          </div>
        ))}
      </div>

      {state.canWrite && state.closesAt && (
        <p className='text-center text-xs text-gray-500'>
          This chat becomes read-only on {formatDateShort(state.closesAt)}.
        </p>
      )}
      {!state.canWrite ? (
        <p
          role='note'
          className='rounded-xl bg-gray-100 p-4 text-center text-sm text-gray-600'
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
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className='flex items-end gap-2'
        >
          <Textarea
            aria-label='Your message'
            placeholder='Write a message'
            rows={1}
            maxLength={MESSAGE_LIMIT}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            className='max-h-32 min-h-10 resize-none bg-white'
          />
          <Button
            type='submit'
            size='icon'
            aria-label='Send'
            disabled={!draft.trim() || send.isPending}
          >
            <Send />
          </Button>
        </form>
      )}
    </div>
  );
}
