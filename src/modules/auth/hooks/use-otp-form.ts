import { authClient } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";
import { authErrorMessage } from "../lib/auth-error";

const otpSchema = z.object({
  pin: z.string().min(6, "PIN must be at least 6 characters long"),
});

export function useOTPForm() {
  const router = useRouter();

  const form = useForm<z.infer<typeof otpSchema>>({
    resolver: zodResolver(otpSchema),
    defaultValues: {
      pin: "",
    },
  });

  async function onSubmit(data: z.infer<typeof otpSchema>) {
    const { data: session } = await authClient.getSession();
    if (!session) {
      router.push("/login");
      return;
    }

    const { error } = await authClient.emailOtp.verifyEmail({
      email: session.user.email,
      otp: data.pin,
    });

    if (error) {
      toast.error("Failed to verify OTP: " + authErrorMessage(error));
      return;
    }
    toast.success("OTP verified successfully!");
    router.push("/");
    router.refresh();
  }

  return {
    form,
    onSubmit,
    isLoading: form.formState.isSubmitting,
  };
}
