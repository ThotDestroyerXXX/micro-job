"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { sendVerificationCode } from "../../lib/send-verification-code";
import { toast } from "sonner";
import OTPSection from "../sections/otp-section";
import OTPVerificationSkeleton from "../components/otp-skeleton";
import SignOutButton from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";

const RESEND_AFTER = 30;

export default function OTPVerificationView({
  email,
}: Readonly<{ email: string }>) {
  const [isLoading, setIsLoading] = useState(false);
  /** Seconds until another code may be asked for */
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const handleSendOTP = async () => {
    setIsLoading(true);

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
      setIsLoading(false);
      setWait(RESEND_AFTER);
    }
  };

  if (isLoading) return <OTPVerificationSkeleton />;

  return (
    <div className='min-h-screen flex flex-col items-center justify-center gap-4 p-4 text-center'>
      <h1 className='text-2xl font-bold'>Verify your email</h1>
      <p className='break-all text-gray-600'>Enter the code sent to {email}.</p>
      <OTPSection />
      {wait === 0 ? (
        <p>
          Didn&apos;t receive the code?
          <Button
            onClick={handleSendOTP}
            className='text-blue-600 hover:underline text-sm'
            variant={"link"}
            size={"sm"}
          >
            Resend
          </Button>
        </p>
      ) : (
        <p className='text-gray-500 text-sm'>
          Resend available in {wait} second{wait === 1 ? "" : "s"}
        </p>
      )}
      <p className='text-sm'>
        Wrong address?{" "}
        <Link href='/profile/settings#contact' className='text-blue-600'>
          Change it in your settings
        </Link>
      </p>
      <div className='flex flex-wrap items-center justify-center gap-3'>
        <Button asChild variant='outline'>
          <Link href='/'>Do this later</Link>
        </Button>
        <SignOutButton variant='ghost' />
      </div>
    </div>
  );
}
