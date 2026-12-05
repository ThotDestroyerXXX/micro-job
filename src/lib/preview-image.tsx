/** The picture shown when a link to the site is shared. */
import { ImageResponse } from "next/og";
import { logoFont, textFonts } from "./image-fonts";
import { BRAND_COLOR, SITE_NAME, SITE_TAGLINE } from "./site";

export const PREVIEW_SIZE = { width: 1200, height: 630 };

/** Long text is cut, so that it never runs off the picture. */
const cut = (text: string, length: number) =>
  text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text;

/** The picture for any page that is not a public job. */
export const sitePreview = () =>
  previewImage({
    title: SITE_TAGLINE,
    lines: ["Find work nearby, or hire someone local."],
  });

export async function previewImage({
  title,
  lines = [],
}: {
  title: string;
  lines?: string[];
}) {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        background: "white",
        color: "#171717",
        fontFamily: "IBM Plex Sans",
        borderBottom: `24px solid ${BRAND_COLOR}`,
      }}
    >
      <div style={{ display: "flex", fontFamily: "Baumans", fontSize: 56 }}>
        {SITE_NAME}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: title.length > 48 ? 60 : 76,
          fontWeight: 600,
          lineHeight: 1.15,
          wordBreak: "break-word",
        }}
      >
        {cut(title, 100)}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          fontSize: 36,
          color: "#525252",
        }}
      >
        {lines.map((line) => (
          <div key={line} style={{ display: "flex" }}>
            {cut(line, 60)}
          </div>
        ))}
      </div>
    </div>,
    { ...PREVIEW_SIZE, fonts: [await logoFont(), ...(await textFonts())] }
  );
}
