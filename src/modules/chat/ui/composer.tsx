"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PHOTO_TYPES, photoProblem } from "@/modules/photo/config/photo.config";
import { usePhotoUpload } from "@/modules/photo/lib/use-photo-upload";
import { useTRPC } from "@/trpc/client";
import { MESSAGE_LIMIT } from "../config/chat.config";

/** Where a message is written: text, one photo, or both. */
export default function Composer({
  applicationId,
}: Readonly<{ applicationId: string }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const upload = usePhotoUpload();
  const [draft, setDraft] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isSending, setIsSending] = useState(false);
  const send = useMutation(trpc.chat.send.mutationOptions());

  const choose = (chosen: File | undefined) => {
    if (!chosen) return;
    const problem = photoProblem(chosen);
    if (problem) return toast.error(problem);
    setFile(chosen);
  };

  const submit = async () => {
    const body = draft.trim();
    if ((!body && !file) || isSending) return;
    setIsSending(true);
    try {
      const photo = file ? await upload(file, "chat") : undefined;
      await send.mutateAsync({ applicationId, body, photo });
      setDraft("");
      setFile(null);
    } catch (error) {
      // What was written stays, to be sent again
      toast.error(error instanceof Error ? error.message : "Not sent");
    }
    await queryClient.invalidateQueries(trpc.chat.pathFilter());
    setIsSending(false);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className='space-y-2'
    >
      {file && (
        <p className='flex items-center gap-2 rounded-md border p-2 text-sm'>
          <ImagePlus className='h-4 w-4 shrink-0 text-muted-foreground' />
          <span className='min-w-0 flex-1 truncate'>{file.name}</span>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            className='h-7 w-7'
            aria-label='Remove photo'
            onClick={() => setFile(null)}
          >
            <X />
          </Button>
        </p>
      )}
      <div className='flex items-end gap-2'>
        <label className='flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-md border text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:bg-accent'>
          <ImagePlus className='h-4 w-4' />
          <input
            type='file'
            aria-label='Attach a photo'
            accept={PHOTO_TYPES.join()}
            className='sr-only'
            onChange={(event) => {
              choose(event.target.files?.[0]);
              // So that the same file can be chosen again
              event.target.value = "";
            }}
          />
        </label>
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
          className='max-h-32 min-h-10 min-w-0 resize-none'
        />
        <Button
          type='submit'
          size='icon'
          className='size-10'
          aria-label='Send'
          disabled={(!draft.trim() && !file) || isSending}
        >
          <Send />
        </Button>
      </div>
    </form>
  );
}
