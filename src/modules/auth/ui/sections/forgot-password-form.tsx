"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { authClient } from "@/lib/auth-client";
import {
  forgotPasswordSchema,
  ResetPasswordData,
  resetPasswordSchema,
} from "../../config/auth-form.config";
import { authErrorMessage } from "../../lib/auth-error";
import { AuthCard } from "../components/auth-card";
import { FormFieldWrapper } from "../components/form-field-wrapper";

function EmailStep({ onSent }: Readonly<{ onSent: (email: string) => void }>) {
  const form = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const submit = async ({ email }: { email: string }) => {
    const { error } = await authClient.emailOtp.requestPasswordReset({ email });
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    // The same answer whether or not the address has an account
    toast.success("If an account uses that email, a code is on its way.");
    onSent(email);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className='space-y-4'>
        <FormFieldWrapper
          control={form.control}
          name='email'
          label='Email'
          placeholder='johndoe@example.com'
          type='email'
        />
        <Button
          type='submit'
          size='lg'
          className='w-full'
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? "Sending..." : "Email me a code"}
        </Button>
      </form>
    </Form>
  );
}

function ResetStep({ email }: Readonly<{ email: string }>) {
  const router = useRouter();
  const form = useForm<ResetPasswordData>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: "", password: "", confirmPassword: "" },
  });

  const submit = async ({ code, password }: ResetPasswordData) => {
    const { error } = await authClient.emailOtp.resetPassword({
      email,
      otp: code,
      password,
    });
    if (error) {
      toast.error(authErrorMessage(error));
      return;
    }
    toast.success("Password changed. Log in with the new one.");
    router.push("/login");
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(submit)} className='space-y-4'>
        <FormFieldWrapper
          control={form.control}
          name='code'
          label='Code from the email'
          placeholder='123456'
        />
        <FormFieldWrapper
          control={form.control}
          name='password'
          label='New Password'
          placeholder='••••••••'
          type='password'
        />
        <FormFieldWrapper
          control={form.control}
          name='confirmPassword'
          label='Confirm New Password'
          placeholder='••••••••'
          type='password'
        />
        <Button
          type='submit'
          size='lg'
          className='w-full'
          disabled={form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? "Saving..." : "Set New Password"}
        </Button>
      </form>
    </Form>
  );
}

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState<string | null>(null);

  return (
    <AuthCard
      title='Reset Password'
      description={
        email
          ? `Enter the code sent to ${email} and choose a new password.`
          : "We email you a code to set a new password."
      }
      footerText='Remembered it?'
      footerLinkText='Login'
      footerLinkHref='/login'
      className='w-full max-w-md'
    >
      {email ? <ResetStep email={email} /> : <EmailStep onSent={setEmail} />}
    </AuthCard>
  );
}
