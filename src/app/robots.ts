import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteOrigin } from "@/lib/site";

/** Pages for signed-in people, and links that carry a secret. */
const PRIVATE = [
  "/api/",
  "/admin",
  "/appeal",
  "/applications",
  "/dashboard",
  "/earnings",
  "/job/create",
  "/job/manage-applications",
  "/job/*/edit",
  "/messages",
  "/profile",
  "/saved",
  "/unsubscribe",
  "/users",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  // The site's address is read when asked for, not when built
  await connection();
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
