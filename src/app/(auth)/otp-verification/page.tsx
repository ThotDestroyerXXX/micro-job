import OTPVerificationView from "@/modules/auth/ui/views/otp-verification-view";
import { requireSession } from "@/lib/session";
import { redirect } from "next/navigation";

// The code is emailed at sign-up and on request, never while rendering this page
const Page = async () => {
  const session = await requireSession();
  if (session.user.emailVerified) redirect("/");

  return <OTPVerificationView email={session.user.email} />;
};

export default Page;
