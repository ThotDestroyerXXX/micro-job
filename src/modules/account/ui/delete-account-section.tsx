"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import ActionDialog from "@/components/action-dialog";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { reloadAt } from "@/lib/full-reload";
import { useTRPC } from "@/trpc/client";
import { deleteAccountSchema } from "../config/account.config";

function DeleteButton() {
  const trpc = useTRPC();
  const [password, setPassword] = useState("");
  const remove = useMutation(
    trpc.account.delete.mutationOptions({
      onSuccess: async () => {
        // The session is gone already; this clears the cookie
        await authClient.signOut();
        reloadAt("/");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );

  return (
    <ActionDialog
      trigger={
        <Button variant='destructive' size='sm'>
          Delete account
        </Button>
      }
      title='Delete your account?'
      description='This cannot be undone.'
      submitLabel='Delete my account'
      destructive
      disabled={remove.isPending}
      submit={() => {
        const parsed = deleteAccountSchema.safeParse({ password });
        if (!parsed.success) return parsed.error.issues[0].message;
        return remove.mutateAsync(parsed.data);
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor='delete-password'>Your password</Label>
        <Input
          id='delete-password'
          type='password'
          autoComplete='current-password'
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
    </ActionDialog>
  );
}

function OpenWork() {
  const trpc = useTRPC();
  const blockers = useQuery(trpc.account.deletionBlockers.queryOptions());

  if (!blockers.data) {
    return (
      <p className='text-muted-foreground'>
        {blockers.error?.message ?? "Loading..."}
      </p>
    );
  }
  if (blockers.data.length === 0) return <DeleteButton />;
  return (
    <div className='space-y-2'>
      <p>Finish or cancel this work first:</p>
      <ul className='list-disc space-y-1 pl-5'>
        {blockers.data.map((item) => (
          <li key={item.applicationId} className='break-words'>
            <Link
              href={
                item.asEmployer
                  ? `/job/manage-applications/${item.jobId}`
                  : "/applications"
              }
              className='text-primary underline'
            >
              {item.title ?? "A job"}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function DeleteAccountSection({
  isAdmin,
}: Readonly<{ isAdmin: boolean }>) {
  return (
    <Panel title='Delete account' anchor='delete' className='border-destructive/40'>
      <div className='space-y-3 p-4 text-sm'>
        <p className='text-muted-foreground'>
          Your name, email, phone number, photo, profile and sign-in are
          removed, your jobs leave the site and pending applications close.
          Work, pay, reviews and messages you shared stay with the other person,
          under &ldquo;Deleted member&rdquo;.
        </p>
        {isAdmin ? (
          <p>Administrator accounts cannot be deleted here.</p>
        ) : (
          <OpenWork />
        )}
      </div>
    </Panel>
  );
}
