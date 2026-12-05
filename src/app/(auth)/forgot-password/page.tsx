import { unlisted } from "@/lib/page-metadata";
import ForgotPasswordView from "@/modules/auth/ui/views/forgot-password-view";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata = unlisted("Reset password");

const Page = async () => {
  // Signed-in people change their password in their settings
  if (await getSession()) redirect("/profile/settings#password");

  return <ForgotPasswordView />;
};

export default Page;
