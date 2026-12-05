import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteOrigin } from "@/lib/site";
import { listedJobAddresses } from "@/modules/job/server/seo";

const PAGES = ["/", "/job", "/help", "/terms", "/privacy"];

/** Built on request, so that closed and hidden jobs leave it at once. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const site = siteOrigin();
  const jobs = await listedJobAddresses();
  return [
    ...PAGES.map((path) => ({ url: `${site}${path}` })),
    ...jobs.map((found) => ({
      url: `${site}/job/${found.id}`,
      lastModified: found.updatedAt ?? undefined,
    })),
  ];
}
