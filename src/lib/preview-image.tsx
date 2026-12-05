/** The picture shown when a link to the site is shared. */
import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "./site";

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

export function previewImage({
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
        color: "white",
        background: "linear-gradient(135deg, #2563eb, #7e22ce)",
      }}
    >
      <div style={{ display: "flex", fontSize: 40, opacity: 0.85 }}>
        {SITE_NAME}
      </div>
      <div
        style={{
          display: "flex",
          fontSize: title.length > 48 ? 60 : 76,
          fontWeight: 700,
          lineHeight: 1.15,
          wordBreak: "break-word",
        }}
      >
        {cut(title, 100)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 38 }}>
        {lines.map((line) => (
          <div key={line} style={{ display: "flex", opacity: 0.9 }}>
            {cut(line, 60)}
          </div>
        ))}
      </div>
    </div>,
    PREVIEW_SIZE
  );
}
