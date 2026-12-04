import { timingSafeEqual } from "node:crypto";
import { runDailyTasks } from "@/modules/application/server/settle";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Vercel sends the secret with every scheduled call; nobody else has it. */
function isAllowed(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!isAllowed(request)) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await runDailyTasks());
}
