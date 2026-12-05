"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendVerificationCode } from "@/modules/auth/lib/send-verification-code";

export default function VerifyEmailButton({
  label = "Verify",
  className,
}: Readonly<{ label?: string; className?: string }>) {
  const [isSending, setIsSending] = useState(false);
  const router = useRouter();

  const handleClick = async () => {
    setIsSending(true);
    const { error } = await sendVerificationCode();
    if (error) {
      toast.error(error);
      setIsSending(false);
      return;
    }
    toast.success("Verification code sent to your email");
    router.push("/otp-verification");
  };

  return (
    <Button
      variant='outline'
      size='sm'
      type='button'
      className={className}
      onClick={handleClick}
      disabled={isSending}
    >
      {isSending ? "Sending..." : label}
    </Button>
  );
}
