import { unlisted } from "@/lib/page-metadata";
import LoginForm from "@/modules/auth/ui/sections/login-form";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata = unlisted("Log in");

const Page = async () => {
  if (await getSession()) redirect("/");

  return <LoginForm />;
};

export default Page;
