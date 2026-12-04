"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useTRPC } from "@/trpc/client";
import { EMAIL_GROUPS, GROUP_LABELS } from "../config/preferences";

export default function EmailSettings({
  isAdmin,
}: Readonly<{ isAdmin: boolean }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const settings = useQuery(trpc.notification.preferences.queryOptions());
  const refresh = () =>
    queryClient.invalidateQueries(trpc.notification.preferences.queryFilter());
  const save = useMutation(
    trpc.notification.setPreference.mutationOptions({
      onSuccess: refresh,
      onError: async (error) => {
        toast.error(error.message);
        await refresh();
      },
    })
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <Mail className='h-5 w-5' />
          Email Notifications
        </CardTitle>
        <CardDescription>
          The bell always shows everything. Codes and notices about your account
          are always emailed.
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        {!settings.data ? (
          <p className='text-sm text-gray-500'>
            {settings.error?.message ?? "Loading..."}
          </p>
        ) : (
          EMAIL_GROUPS.filter((group) => isAdmin || group !== "moderation").map(
            (group) => (
              <div
                key={group}
                className='flex items-center justify-between gap-4'
              >
                <label htmlFor={`email-${group}`} className='min-w-0'>
                  <span className='block font-medium'>
                    {GROUP_LABELS[group].label}
                  </span>
                  <span className='block text-sm text-gray-600'>
                    {GROUP_LABELS[group].description}
                  </span>
                </label>
                <Switch
                  id={`email-${group}`}
                  // Shows the new choice while it is being saved
                  checked={
                    save.isPending && save.variables.group === group
                      ? save.variables.enabled
                      : settings.data[group]
                  }
                  disabled={save.isPending}
                  onCheckedChange={(enabled) => save.mutate({ group, enabled })}
                />
              </div>
            )
          )
        )}
      </CardContent>
    </Card>
  );
}
