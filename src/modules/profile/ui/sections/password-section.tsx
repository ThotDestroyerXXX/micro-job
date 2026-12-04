"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import {
  ChangePasswordData,
  changePasswordSchema,
} from "@/modules/auth/config/auth-form.config";
import { authErrorMessage } from "@/modules/auth/lib/auth-error";
import { FormFieldWrapper } from "@/modules/auth/ui/components/form-field-wrapper";

const FIELDS = [
  { name: "currentPassword", label: "Current Password" },
  { name: "password", label: "New Password" },
  { name: "confirmPassword", label: "Confirm New Password" },
] as const;

const EMPTY = { currentPassword: "", password: "", confirmPassword: "" };

export default function PasswordSection() {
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
    form.reset(EMPTY);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <KeyRound className='h-5 w-5' />
          Change Password
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(submit)}
            className='max-w-sm space-y-4'
          >
            {FIELDS.map((field) => (
              <FormFieldWrapper
                key={field.name}
                control={form.control}
                name={field.name}
                label={field.label}
                placeholder='••••••••'
                type='password'
              />
            ))}
            <Button type='submit' disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Saving..." : "Change Password"}
            </Button>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
