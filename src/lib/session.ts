import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "./auth";

/** The current session, looked up at most once per request. */
export const getSession = cache(async () =>
  auth.api.getSession({ headers: await headers() })
);

/** For pages that only signed-in users may open. */
export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}
