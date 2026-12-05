import { ImageResponse } from "next/og";
import { logoFont } from "@/lib/image-fonts";
import { BRAND_COLOR } from "@/lib/site";

// Drawn large, and made smaller by the browser
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** The tab icon: the first letter of the wordmark on the site's green. */
export default async function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND_COLOR,
        borderRadius: 12,
        color: "white",
        fontFamily: "Baumans",
        fontSize: 54,
      }}
    >
      M
    </div>,
    { ...size, fonts: [await logoFont()] }
  );
}
