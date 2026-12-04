import { withinLimit } from "@/db/usage-limit";
import { getSession } from "@/lib/session";
import { exportAccount } from "@/modules/account/server/export";

export const dynamic = "force-dynamic";

const PER_DAY = 5;
const DAY = 24 * 60 * 60 * 1000;

const refuse = (message: string, status: number) =>
  new Response(message, { status });

/** The signed-in person's own data, as a file. */
export async function GET() {
  const session = await getSession();
  if (!session) return refuse("Log in to download your data.", 401);
  if (session.user.banned) return refuse("This account is suspended.", 403);
  const allowed = await withinLimit(`export:${session.user.id}`, {
    max: PER_DAY,
    windowMs: DAY,
  });
  if (!allowed) {
    return refuse("You have downloaded your data several times today.", 429);
  }

  const data = await exportAccount(session.user.id);
  const today = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="microjob-data-${today}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
