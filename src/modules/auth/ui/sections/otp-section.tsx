"use client";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useOTPForm } from "../../hooks/use-otp-form";
import { REGEXP_ONLY_DIGITS } from "input-otp";

export default function OTPSection() {
  const { form, onSubmit, isLoading } = useOTPForm();

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => onSubmit(data))}
        className='space-y-4'
      >
        <FormField
          control={form.control}
          name='pin'
          render={({ field }) => (
            <FormItem className='justify-items-center'>
              <FormControl>
                <InputOTP
                  maxLength={6}
                  {...field}
                  pattern={REGEXP_ONLY_DIGITS}
                  aria-label='Code from the email'
                >
                  {/* Small enough for six to fit on the narrowest phone */}
                  <InputOTPGroup className='[&>div]:size-10 sm:[&>div]:size-12'>
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot key={index} index={index} />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type='submit' className='w-full' size='lg' disabled={isLoading}>
          {isLoading ? "Checking..." : "Verify email"}
        </Button>
      </form>
    </Form>
  );
}
