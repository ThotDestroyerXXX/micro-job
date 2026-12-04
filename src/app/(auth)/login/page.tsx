import LoginView from "@/modules/auth/ui/views/login-view";
import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

const Page = async () => {
  if (await getSession()) redirect("/");

  return <LoginView />;
};

export default Page;
