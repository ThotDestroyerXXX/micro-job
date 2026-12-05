"use client";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import {
  ChangePasswordData,
  changePasswordSchema,
} from "@/modules/auth/config/auth-form.config";
import { authErrorMessage } from "@/modules/auth/lib/auth-error";
import { FormFieldWrapper } from "@/modules/auth/ui/components/form-field-wrapper";
import { SaveCancel } from "../components/form-actions";

const FIELDS = [
  { name: "currentPassword", label: "Current password" },
  { name: "password", label: "New password" },
  { name: "confirmPassword", label: "Confirm new password" },
] as const;

const EMPTY = { currentPassword: "", password: "", confirmPassword: "" };

/** Mounted only while changing, so nothing typed stays behind. */
function PasswordForm({ onDone }: Readonly<{ onDone: () => void }>) {
  const form = useForm<ChangePasswordData>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY,
  });

  const submit = async ({ currentPassword, password }: ChangePasswordData) => {
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword: password,
      // Anyone else using the old password is signed out
      revokeOtherSessions: true,
    });
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success("Password changed");
    onDone();
  };

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(submit)}
        className='max-w-sm space-y-4 p-4'
      >
        {FIELDS.map((field) => (
          <FormFieldWrapper
            key={field.name}
            control={form.control}
            name={field.name}
            label={field.label}
            placeholder=''
            type='password'
          />
        ))}
        <SaveCancel isSaving={form.formState.isSubmitting} onCancel={onDone} />
      </form>
    </Form>
  );
}

export default function PasswordSection() {
  const [isEditing, setIsEditing] = useState(false);

  return (
    <Panel
      title='Password'
      anchor='password'
      action={
        !isEditing && (
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => setIsEditing(true)}
          >
            Change password
          </Button>
        )
      }
    >
      {isEditing ? (
        <PasswordForm onDone={() => setIsEditing(false)} />
      ) : (
        <p className='p-4 text-sm text-muted-foreground'>
          Changing it signs you out everywhere else.
        </p>
      )}
    </Panel>
  );
}
