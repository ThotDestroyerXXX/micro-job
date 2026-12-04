"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import ActionDialog from "@/components/action-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
      trigger={<Button variant='destructive'>Delete Account</Button>}
      title='Delete your account?'
      description='This cannot be undone.'
      submitLabel='Delete My Account'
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
      <p className='text-sm text-gray-500'>
        {blockers.error?.message ?? "Loading..."}
      </p>
    );
  }
  if (blockers.data.length === 0) return <DeleteButton />;
  return (
    <div className='space-y-2 text-sm'>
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
              className='text-blue-600'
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
    <Card className='border-red-200'>
      <CardHeader>
        <CardTitle className='flex items-center gap-2 text-red-700'>
          <Trash2 className='h-5 w-5' />
          Delete Account
        </CardTitle>
        <CardDescription>
          Your name, email, phone number, photo, profile and sign-in are
          removed, your jobs leave the site and pending applications close.
          Work, pay, reviews and messages you shared stay with the other person,
          under &ldquo;Deleted member&rdquo;.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isAdmin ? (
          <p className='text-sm text-gray-600'>
            Administrator accounts cannot be deleted here.
          </p>
        ) : (
          <OpenWork />
        )}
      </CardContent>
    </Card>
  );
}
