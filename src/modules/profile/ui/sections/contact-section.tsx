"use client";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Panel } from "@/components/panel";
import StatusBadge from "@/components/status-badge";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import ChangeEmail from "@/modules/account/ui/change-email";
import { useTRPC } from "@/trpc/client";
import { PhoneFormData, phoneInputSchema } from "../../config/profile.config";
import { useRefreshThen } from "../../hooks/use-refresh-then";
import { EditButton, SaveCancel } from "../components/form-actions";
import VerifyEmailButton from "../components/verify-email-button";

function PhoneForm({
  phone,
  onDone,
}: Readonly<{ phone: string | null; onDone: () => void }>) {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const { isRefreshing, refreshThen } = useRefreshThen();
  const form = useForm<PhoneFormData>({
    resolver: zodResolver(phoneInputSchema),
    defaultValues: { phone: phone ?? "" },
  });
  const save = useMutation(
    trpc.profile.updatePhone.mutationOptions({
      onSuccess: async () => {
        toast.success("Phone number saved");
        await queryClient.invalidateQueries();
        refreshThen(onDone);
      },
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
        noValidate
        className='space-y-3'
      >
        <FormField
          control={form.control}
          name='phone'
          render={({ field }) => (
            <FormItem className='max-w-sm'>
              <FormLabel>Phone number (optional)</FormLabel>
              <FormControl>
                <Input type='tel' autoComplete='tel' autoFocus {...field} />
              </FormControl>
              <FormDescription>
                With the country code, for example +62 812 3456 7890.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <SaveCancel
          isSaving={save.isPending || isRefreshing}
          onCancel={onDone}
        />
      </form>
    </Form>
  );
}

export default function ContactSection({
  email,
  phone,
  emailVerified,
}: Readonly<{
  email: string;
  phone: string | null;
  emailVerified: boolean;
}>) {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <Panel title='Contact' anchor='contact'>
      <p className='border-b px-4 py-3 text-sm text-muted-foreground'>
        Private. Shown only to the other side of work that was accepted.
      </p>
      <div className='divide-y text-sm'>
        <div className='flex flex-wrap items-center justify-between gap-3 p-4'>
          <div className='min-w-0 space-y-1'>
            <h3 className='text-muted-foreground'>Email</h3>
            <p className='flex flex-wrap items-center gap-2'>
              <span className='break-all'>{email}</span>
              <StatusBadge tone={emailVerified ? "good" : "waiting"}>
                {emailVerified ? "Verified" : "Unverified"}
              </StatusBadge>
            </p>
          </div>
          <div className='flex gap-2'>
            {!emailVerified && <VerifyEmailButton />}
            <ChangeEmail />
          </div>
        </div>
        <div className='p-4'>
          {isEditing ? (
            <PhoneForm phone={phone} onDone={() => setIsEditing(false)} />
          ) : (
            <div className='flex flex-wrap items-center justify-between gap-3'>
              <div className='min-w-0 space-y-1'>
                <h3 className='text-muted-foreground'>Phone number</h3>
                <p className='break-all'>{phone ?? "None"}</p>
              </div>
              <EditButton of='phone number' onClick={() => setIsEditing(true)} />
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}
