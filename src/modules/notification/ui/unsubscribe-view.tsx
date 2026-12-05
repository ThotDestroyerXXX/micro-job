"use client";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTRPC } from "@/trpc/client";
import { GROUP_LABELS } from "../config/preferences";
import type { Unsubscribe } from "../config/unsubscribe";

export default function UnsubscribeView({
  wanted,
}: Readonly<{ wanted: Unsubscribe }>) {
  const trpc = useTRPC();
  const stop = useMutation(
    trpc.notification.unsubscribe.mutationOptions({
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );
  const { label, description } = GROUP_LABELS[wanted.group];

  return (
    <main className='mx-auto min-h-[60vh] max-w-2xl space-y-4 p-4 sm:p-6'>
      <h1 className='text-2xl font-semibold tracking-tight'>
        Stop these emails?
      </h1>
      <p>
        <span className='font-medium'>{label}:</span> {description}.
      </p>
      {stop.isSuccess ? (
        <p role='status'>
          Done. You will still see these under the bell on the site.
        </p>
      ) : (
        <Button disabled={stop.isPending} onClick={() => stop.mutate(wanted)}>
          Stop these emails
        </Button>
      )}
      <p className='border-t pt-4 text-sm text-muted-foreground'>
        All email settings are in{" "}
        <Link
          href='/profile/settings#emails'
          className='text-primary underline'
        >
          your settings
        </Link>
        .
      </p>
    </main>
  );
}
