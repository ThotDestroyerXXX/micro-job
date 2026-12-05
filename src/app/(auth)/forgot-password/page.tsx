import { unlisted } from "@/lib/page-metadata";
import ForgotPasswordForm from "@/modules/auth/ui/sections/forgot-password-form";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata = unlisted("Reset password");

const Page = async () => {
  // Signed-in people change their password in their settings
  if (await getSession()) redirect("/profile/settings#password");

  return <ForgotPasswordForm />;
};

export default Page;
