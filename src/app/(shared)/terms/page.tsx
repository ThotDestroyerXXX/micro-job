import { listed } from "@/lib/page-metadata";
import Terms from "@/modules/legal/ui/terms";
import { connection } from "next/server";

export const metadata = listed(
  "Terms of Service",
  "The rules for using MicroJob.",
  "/terms"
);

export default async function Page() {
  // The contact address is read when the page is asked for, not when built
  await connection();
  return <Terms />;
}
