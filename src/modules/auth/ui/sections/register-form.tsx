"use client";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { FormFieldWrapper } from "../components/form-field-wrapper";
import { AuthCard } from "../components/auth-card";
import { useRegisterForm } from "../../hooks/use-auth-form";
import { REGISTER_FORM_FIELDS } from "../../config/auth-form.config";
import TermsCheckbox from "../components/terms-checkbox";

/** The two names share a line where there is room; the rest have their own. */
const HALF: string[] = ["firstName", "lastName"];

export default function RegisterForm() {
  const { form, onSubmit, isLoading } = useRegisterForm();

  return (
    <AuthCard
      title='Register'
      footerText='Already have an account?'
      footerLinkText='Log in'
      footerLinkHref='/login'
      className='max-w-md'
    >
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className='grid gap-4 sm:grid-cols-2'
        >
          {REGISTER_FORM_FIELDS.map((field) => (
            <FormFieldWrapper
              key={field.name}
              control={form.control}
              {...field}
              className={cn(
                "grid content-start gap-2",
                !HALF.includes(field.name) && "sm:col-span-2"
              )}
            />
          ))}
          <TermsCheckbox control={form.control} />
          <Button
            type='submit'
            size='lg'
            className='sm:col-span-2'
            disabled={isLoading}
          >
            {isLoading ? "Registering..." : "Register"}
          </Button>
        </form>
      </Form>
    </AuthCard>
  );
}
