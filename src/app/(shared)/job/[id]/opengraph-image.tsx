import { PREVIEW_SIZE, previewImage, sitePreview } from "@/lib/preview-image";
import { SITE_NAME } from "@/lib/site";
import { findListedJob } from "@/modules/job/server/seo";

export const alt = `A job on ${SITE_NAME}`;
export const size = PREVIEW_SIZE;
export const contentType = "image/png";
// Never kept: a job can be closed or hidden at any moment
export const dynamic = "force-dynamic";

export default async function Image({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const found = await findListedJob((await params).id);
  // Anything not public gets the site's own picture, and says nothing
  if (!found) return sitePreview();
  return previewImage({
    title: found.title,
    lines: [found.area, ...(found.pay ? [found.pay] : [])],
  });
}
