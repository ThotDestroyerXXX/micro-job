"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Panel } from "@/components/panel";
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
    <Panel title='Emails' anchor='emails'>
      <p className='border-b px-4 py-3 text-sm text-muted-foreground'>
        The bell always shows everything. Codes and notices about your account
        are always emailed. A switch takes effect as soon as you flip it.
      </p>
      {!settings.data ? (
        <p className='p-4 text-sm text-muted-foreground'>
          {settings.error?.message ?? "Loading..."}
        </p>
      ) : (
        <ul className='divide-y text-sm'>
          {EMAIL_GROUPS.filter(
            (group) => isAdmin || group !== "moderation"
          ).map((group) => (
            <li
              key={group}
              className='flex items-center justify-between gap-4 px-4 py-3'
            >
              <label htmlFor={`email-${group}`} className='min-w-0'>
                <span className='block font-medium'>
                  {GROUP_LABELS[group].label}
                </span>
                <span className='block text-muted-foreground'>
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
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
