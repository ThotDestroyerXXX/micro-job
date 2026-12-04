/**
 * Cloudinary without its SDK: the browser uploads straight to it with a
 * signature made here, so the API secret never leaves the server.
 * https://cloudinary.com/documentation/authentication_signatures
 */
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { PhotoKind, PhotoRef, UploadTicket } from "../config/photo.config";

const API = "https://api.cloudinary.com/v1_1";

export class PhotosUnavailable extends Error {}

/** Names of the files "deleted" by the test double, for tests to inspect. */
export const fakeDestroyed: string[] = [];

// Automated tests set IMAGES=fake so that nothing reaches the real account.
// The flag is ignored on the Vercel production deployment.
const isFake = () =>
  process.env.IMAGES === "fake" && process.env.VERCEL_ENV !== "production";

function settings() {
  if (isFake()) {
    return { cloud: "fake-cloud", apiKey: "fake-key", secret: "fake-secret" };
  }
  const {
    CLOUDINARY_CLOUD_NAME: cloud,
    CLOUDINARY_API_KEY: apiKey,
    CLOUDINARY_API_SECRET: secret,
  } = process.env;
  if (!cloud || !apiKey || !secret) {
    throw new PhotosUnavailable("Cloudinary settings are missing");
  }
  return { cloud, apiKey, secret };
}

const sha1 = (text: string) => createHash("sha1").update(text).digest("hex");

/** SHA-1 of the parameters in alphabetical order, followed by the secret. */
export function signParams(params: Record<string, string>, secret: string) {
  const text = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return sha1(text + secret);
}

/** Each user uploads into a folder of their own, apart from development. */
function folderOf(userId: string) {
  const environment = process.env.VERCEL_ENV === "production" ? "prod" : "dev";
  return `microjob/${environment}/${userId}/`;
}

export function isOwnPhoto(userId: string, publicId: string, kind: PhotoKind) {
  const prefix = `${folderOf(userId)}${kind}-`;
  return (
    publicId.startsWith(prefix) &&
    /^[\w-]+$/.test(publicId.slice(prefix.length))
  );
}

/** Permission to upload one file under a name the server chose. */
export function createUploadTicket(
  userId: string,
  kind: PhotoKind
): UploadTicket {
  const { cloud, apiKey, secret } = settings();
  const publicId = `${folderOf(userId)}${kind}-${randomUUID()}`;
  const signed = {
    allowed_formats: "jpg,png,webp",
    overwrite: "false",
    public_id: publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
    // Applied before the file is stored, which saves space
    transformation: "c_limit,h_2000,w_2000",
  };
  const query = isFake() ? `?id=${encodeURIComponent(publicId)}` : "";

  return {
    publicId,
    url: `${API}/${cloud}/image/upload${query}`,
    fields: {
      ...signed,
      api_key: apiKey,
      signature: signParams(signed, secret),
    },
  };
}

/**
 * Checks that Cloudinary really stored this file in the user's own folder, and
 * returns its address. The address is built here, never taken from the browser.
 */
export function verifyUpload(userId: string, ref: PhotoRef, kind: PhotoKind) {
  const { cloud, secret } = settings();
  const { publicId, version, signature } = ref;
  if (!version || !signature || !isOwnPhoto(userId, publicId, kind)) {
    return null;
  }
  const expected = Buffer.from(
    signParams({ public_id: publicId, version: String(version) }, secret)
  );
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  return `https://res.cloudinary.com/${cloud}/image/upload/v${version}/${publicId}`;
}

export async function destroyPhoto(publicId: string) {
  if (isFake()) {
    fakeDestroyed.push(publicId);
    return;
  }
  const { cloud, apiKey, secret } = settings();
  const signed = {
    invalidate: "true",
    public_id: publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  const response = await fetch(`${API}/${cloud}/image/destroy`, {
    method: "POST",
    body: new URLSearchParams({
      ...signed,
      api_key: apiKey,
      signature: signParams(signed, secret),
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Cloudinary answered ${response.status}`);
}

/** The name inside one of our addresses, or null for any other address. */
export function publicIdOf(url: string) {
  return (
    /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/v\d+\/(microjob\/[\w/-]+)$/.exec(
      url
    )?.[1] ?? null
  );
}
