import ForgotPasswordView from "@/modules/auth/ui/views/forgot-password-view";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

const Page = async () => {
  // Signed-in people change their password on their profile
  if (await getSession()) redirect("/profile");

  return <ForgotPasswordView />;
};

export default Page;
