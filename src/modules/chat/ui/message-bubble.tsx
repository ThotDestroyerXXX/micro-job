"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flag, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ActionDialog from "@/components/action-dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn, getTimeAgo } from "@/lib/utils";
import ReportDialog from "@/modules/report/ui/report-dialog";
import { useTRPC } from "@/trpc/client";
import { editMessageSchema, MESSAGE_LIMIT } from "../config/chat.config";

export interface ShownMessage {
  id: string;
  mine: boolean;
  body: string;
  photo: boolean;
  deleted: boolean;
  edited: boolean;
  canEdit: boolean;
  canDelete: boolean;
  sentAt: Date;
  seen: boolean;
}

const iconButton =
  "cursor-pointer rounded-sm p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

/** Changing or taking back something one wrote. */
function OwnActions({ message }: Readonly<{ message: ShownMessage }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(message.body);
  const settle = {
    onSuccess: () => queryClient.invalidateQueries(trpc.chat.pathFilter()),
    onError: async (error: { message: string }) => {
      toast.error(error.message);
      await queryClient.invalidateQueries(trpc.chat.pathFilter());
    },
  };
  const edit = useMutation(trpc.chat.edit.mutationOptions(settle));
  const remove = useMutation(trpc.chat.remove.mutationOptions(settle));

  return (
    <div className='flex shrink-0'>
      {message.canEdit && (
        <ActionDialog
          trigger={
            <button
              type='button'
              aria-label='Edit message'
              className={iconButton}
              onClick={() => setDraft(message.body)}
            >
              <Pencil className='h-3.5 w-3.5' />
            </button>
          }
          title='Edit message'
          description='It will be marked as edited.'
          submitLabel='Save'
          disabled={edit.isPending}
          submit={() => {
            const parsed = editMessageSchema.safeParse({
              messageId: message.id,
              body: draft,
            });
            if (!parsed.success) return parsed.error.issues[0].message;
            return edit.mutateAsync(parsed.data);
          }}
        >
          <Textarea
            aria-label='New text'
            value={draft}
            maxLength={MESSAGE_LIMIT}
            onChange={(event) => setDraft(event.target.value)}
          />
        </ActionDialog>
      )}
      {message.canDelete && (
        <ActionDialog
          trigger={
            <button
              type='button'
              aria-label='Delete message'
              className={iconButton}
            >
              <Trash2 className='h-3.5 w-3.5' />
            </button>
          }
          title='Delete message?'
          description='It disappears for both of you. A moderator can still see it if the conversation is reported.'
          submitLabel='Delete message'
          destructive
          disabled={remove.isPending}
          submit={() => remove.mutateAsync({ messageId: message.id })}
        />
      )}
    </div>
  );
}

export default function MessageBubble({
  message,
  author,
  onPhotoLoad,
}: Readonly<{
  message: ShownMessage;
  /** The other side's name */
  author: string;
  onPhotoLoad: () => void;
}>) {
  const { mine, deleted } = message;
  const source = `/api/chat-photo/${message.id}`;

  return (
    <div className={cn("flex items-end gap-1", mine && "justify-end")}>
      {mine && <OwnActions message={message} />}
      <div
        className={cn(
          "max-w-[80%] min-w-0 rounded-md px-3 py-2 text-sm",
          mine ? "bg-primary text-primary-foreground" : "bg-muted"
        )}
      >
        {message.photo && (
          <a href={source} target='_blank' rel='noreferrer'>
            {/* Private, so it cannot go through the image optimiser */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={source}
              alt={mine ? "Photo you sent" : `Photo from ${author}`}
              onLoad={onPhotoLoad}
              className='mb-1 max-h-64 min-h-16 min-w-16 rounded-sm object-contain'
            />
          </a>
        )}
        {deleted ? (
          <p className='italic opacity-80'>Message deleted</p>
        ) : (
          message.body && (
            <p className='whitespace-pre-wrap break-words'>{message.body}</p>
          )
        )}
        <p
          className={cn(
            "mt-1 text-[11px]",
            mine ? "text-primary-foreground/80" : "text-muted-foreground"
          )}
        >
          {getTimeAgo(message.sentAt)}
          {message.edited && " · edited"}
          {mine && message.seen && " · Seen"}
        </p>
      </div>
      {!mine && (
        <ReportDialog
          targetType='message'
          targetId={message.id}
          trigger={
            <button
              type='button'
              aria-label='Report message'
              className='cursor-pointer rounded-sm p-1 text-muted-foreground/60 outline-none hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring'
            >
              <Flag className='h-3.5 w-3.5' />
            </button>
          }
        />
      )}
    </div>
  );
}
