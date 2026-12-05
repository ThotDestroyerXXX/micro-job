"use client";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className='mx-auto max-w-lg p-4 sm:p-6'>
      <Card className='border-0 bg-white py-6 shadow-lg'>
        <CardHeader>
          <CardTitle className='text-2xl'>Stop these emails?</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <p>
            <span className='font-medium text-gray-900'>{label}:</span>{" "}
            {description}.
          </p>
          {stop.isSuccess ? (
            <p role='status'>
              Done. You will still see these under the bell on the site.
            </p>
          ) : (
            <Button
              disabled={stop.isPending}
              onClick={() => stop.mutate(wanted)}
            >
              Stop These Emails
            </Button>
          )}
          <p className='text-sm text-gray-600'>
            All email settings are in{" "}
            <Link href='/profile/settings#emails' className='text-blue-600'>
              your settings
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
