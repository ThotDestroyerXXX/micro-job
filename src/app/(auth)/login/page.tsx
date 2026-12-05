import { unlisted } from "@/lib/page-metadata";
import LoginView from "@/modules/auth/ui/views/login-view";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata = unlisted("Log in");

const Page = async () => {
  if (await getSession()) redirect("/");

  return <LoginView />;
};

export default Page;
