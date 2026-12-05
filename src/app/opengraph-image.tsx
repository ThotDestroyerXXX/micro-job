import { PREVIEW_SIZE, sitePreview } from "@/lib/preview-image";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const alt = `${SITE_NAME}: ${SITE_TAGLINE}`;
export const size = PREVIEW_SIZE;
export const contentType = "image/png";

export default function Image() {
  return sitePreview();
}
