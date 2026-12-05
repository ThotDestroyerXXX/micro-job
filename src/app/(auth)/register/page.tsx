import { unlisted } from "@/lib/page-metadata";
import RegisterForm from "@/modules/auth/ui/sections/register-form";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata = unlisted("Register");

const Page = async () => {
  if (await getSession()) redirect("/");

  return <RegisterForm />;
};

export default Page;
