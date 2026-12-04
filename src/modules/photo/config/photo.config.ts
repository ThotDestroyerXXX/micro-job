import { z } from "zod";

export const MAX_JOB_PHOTOS = 4;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const PHOTO_KINDS = ["job", "avatar", "chat"] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

/**
 * Points at a photo. A new upload carries the proof Cloudinary returned for it;
 * a photo already on one of the user's jobs only needs its name.
 */
export const photoRefSchema = z.object({
  publicId: z.string().min(1).max(200),
  version: z.number().int().positive().optional(),
  signature: z.string().max(100).optional(),
});
export type PhotoRef = z.infer<typeof photoRefSchema>;

export const jobPhotosSchema = z
  .array(photoRefSchema)
  .max(MAX_JOB_PHOTOS, `At most ${MAX_JOB_PHOTOS} photos`)
  .default([]);

/** What the server hands the browser so that it can upload one file. */
export interface UploadTicket {
  publicId: string;
  url: string;
  fields: Record<string, string>;
}

/** Why a chosen file cannot be used, or null if it can. */
export function photoProblem(file: { type: string; size: number }) {
  if (!PHOTO_TYPES.includes(file.type)) {
    return "Photos must be JPG, PNG or WebP";
  }
  if (file.size > MAX_PHOTO_BYTES) return "Photos can be at most 5 MB";
  return null;
}

export const PHOTO_SIZES = {
  avatar: "c_fill,g_face,w_200,h_200",
  card: "c_fill,w_640,h_360",
  gallery: "c_limit,w_1280,h_960",
  thumbnail: "c_fill,w_400,h_300",
} as const;

/** Asks Cloudinary for a suitably small version. Other addresses are kept. */
export function photoUrl(url: string, size: keyof typeof PHOTO_SIZES) {
  if (!url.startsWith("https://res.cloudinary.com/")) return url;
  return url.replace(
    "/image/upload/",
    `/image/upload/${PHOTO_SIZES[size]},f_auto,q_auto/`
  );
}
