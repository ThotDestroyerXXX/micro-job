"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import SignOutButton from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";
import { sendVerificationCode } from "../../lib/send-verification-code";
import { AuthCard } from "../components/auth-card";
import OTPSection from "../sections/otp-section";

const RESEND_AFTER = 30;

export default function OTPVerificationView({
  email,
}: Readonly<{ email: string }>) {
  const [isSending, setIsSending] = useState(false);
  /** Seconds until another code may be asked for */
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const handleSendOTP = async () => {
    setIsSending(true);

    try {
      const result = await sendVerificationCode();

      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Verification code sent to your email");
      }
    } catch (error) {
      console.error("Failed to send verification code:", error);
      toast.error("Failed to send verification code");
    } finally {
      setIsSending(false);
      setWait(RESEND_AFTER);
    }
  };

  return (
    <AuthCard
      title='Verify your email'
      description={`Enter the code sent to ${email}.`}
    >
      <div className='space-y-4 text-sm'>
        <OTPSection />
        {wait === 0 ? (
          <p>
            Didn&apos;t receive the code?{" "}
            <Button
              type='button'
              variant='link'
              className='h-auto p-0 underline'
              disabled={isSending}
              onClick={handleSendOTP}
            >
              {isSending ? "Sending..." : "Resend"}
            </Button>
          </p>
        ) : (
          <p className='text-muted-foreground'>
            Resend available in {wait} second{wait === 1 ? "" : "s"}
          </p>
        )}
        <p>
          Wrong address?{" "}
          <Link
            href='/profile/settings#contact'
            className='text-primary underline'
          >
            Change it in your settings
          </Link>
        </p>
        <div className='flex flex-wrap justify-between gap-2 border-t pt-4'>
          <Button asChild variant='outline'>
            <Link href='/'>Do this later</Link>
          </Button>
          <SignOutButton variant='ghost' />
        </div>
      </div>
    </AuthCard>
  );
}
