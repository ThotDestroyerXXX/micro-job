import { unlisted } from "@/lib/page-metadata";
import RegisterView from "@/modules/auth/ui/views/register-view";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export const metadata = unlisted("Register");

const Page = async () => {
  if (await getSession()) redirect("/");

  return <RegisterView />;
};

export default Page;
