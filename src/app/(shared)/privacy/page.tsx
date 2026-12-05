import { listed } from "@/lib/page-metadata";
import Privacy from "@/modules/legal/ui/privacy";
import { connection } from "next/server";

export const metadata = listed(
  "Privacy Policy",
  "What MicroJob collects about you, why, and your choices.",
  "/privacy"
);

export default async function Page() {
  // The contact address is read when the page is asked for, not when built
  await connection();
  return <Privacy />;
}
