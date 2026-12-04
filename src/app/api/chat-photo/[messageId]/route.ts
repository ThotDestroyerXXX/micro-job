/**
 * Chat photos are served through here, so that only the two people in the
 * conversation, or a moderator looking into a report, can open them.
 */
import { getSession } from "@/lib/session";
import { findChatPhoto } from "@/modules/chat/server/chat";
import { fetchPrivatePhoto } from "@/modules/photo/server/cloudinary";

export const dynamic = "force-dynamic";

const refuse = (status: number) => new Response(null, { status });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ messageId: string }> }
) {
  const session = await getSession();
  if (!session || session.user.banned) return refuse(401);

  const { messageId } = await params;
  const photo = await findChatPhoto(messageId, {
    id: session.user.id,
    isAdmin: session.user.role === "admin",
  });
  // The same answer whether there is no photo or it is not theirs to see
  if (!photo) return refuse(404);

  const upstream = await fetchPrivatePhoto(photo.publicId, photo.version).catch(
    (error) => {
      console.error("Could not fetch a chat photo:", error);
      return null;
    }
  );
  const type = upstream?.headers.get("content-type");
  if (!upstream?.ok || !type?.startsWith("image/")) return refuse(502);

  return new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": "inline",
      // Only the viewer's own browser may keep a copy, and not for long
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
