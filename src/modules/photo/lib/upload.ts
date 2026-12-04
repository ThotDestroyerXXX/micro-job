import type { PhotoRef, UploadTicket } from "../config/photo.config";

interface CloudinaryResponse {
  public_id: string;
  version: number;
  signature: string;
  error?: { message?: string };
}

/** Sends a file straight from the browser to Cloudinary. */
export async function uploadPhoto(
  file: File,
  ticket: UploadTicket
): Promise<PhotoRef> {
  const body = new FormData();
  for (const [name, value] of Object.entries(ticket.fields)) {
    body.append(name, value);
  }
  body.append("file", file);

  const response = await fetch(ticket.url, { method: "POST", body });
  const result = (await response
    .json()
    .catch(() => null)) as CloudinaryResponse | null;
  if (!response.ok || !result?.signature) {
    console.error("Photo upload failed:", result?.error?.message);
    throw new Error("A photo could not be uploaded. Please try again.");
  }
  return {
    publicId: result.public_id,
    version: result.version,
    signature: result.signature,
  };
}
