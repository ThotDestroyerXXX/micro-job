"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { FormFieldWrapper } from "../components/form-field-wrapper";
import { AuthCard } from "../components/auth-card";
import { useLoginForm } from "../../hooks/use-auth-form";
import { LOGIN_FORM_FIELDS } from "../../config/auth-form.config";

export default function LoginForm() {
  const { form, onSubmit, isLoading } = useLoginForm();

  return (
    <AuthCard
      title='Log in'
      footerText='No account yet?'
      footerLinkText='Register'
      footerLinkHref='/register'
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className='flex flex-col gap-4'
        >
          {LOGIN_FORM_FIELDS.map((field) => (
            <FormFieldWrapper
              key={field.name}
              control={form.control}
              {...field}
            />
          ))}
          <Link
            href='/forgot-password'
            className='self-end text-sm text-primary underline'
          >
            Forgot password?
          </Link>
          <Button type='submit' size='lg' disabled={isLoading}>
            {isLoading ? "Logging in..." : "Log in"}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}
