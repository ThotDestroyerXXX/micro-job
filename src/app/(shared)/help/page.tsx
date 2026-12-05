import { listed } from "@/lib/page-metadata";
import Help from "@/modules/legal/ui/help";
import { connection } from "next/server";

export const metadata = listed(
  "Help",
  "Answers about finding work, hiring, pay, reviews and your account.",
  "/help"
);

export default async function Page() {
  // The contact address is read when the page is asked for, not when built
  await connection();
  return <Help />;
}
