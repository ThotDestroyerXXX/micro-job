/**
 * The address mail programs use for their own "unsubscribe" button (RFC 8058).
 * Only a POST changes anything: scanners that merely open links do no harm.
 */
import { readUnsubscribe } from "@/modules/notification/config/unsubscribe";
import { setPreference } from "@/modules/notification/server/preferences";
import { isValidUnsubscribe } from "@/modules/notification/server/unsubscribe";

export const dynamic = "force-dynamic";

const read = (request: Request) =>
  readUnsubscribe(Object.fromEntries(new URL(request.url).searchParams));

export async function POST(request: Request) {
  const wanted = read(request);
  if (
    !wanted ||
    !isValidUnsubscribe(wanted.userId, wanted.group, wanted.signature)
  ) {
    return new Response("This link is not valid.", { status: 400 });
  }
  await setPreference(wanted.userId, wanted.group, false);
  return new Response("Unsubscribed.");
}

export function GET(request: Request) {
  const { search } = new URL(request.url);
  return Response.redirect(new URL(`/unsubscribe${search}`, request.url), 303);
}
