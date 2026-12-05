/** The fonts of pictures drawn on the server. Server only. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const folder = () => join(process.cwd(), "src/app/fonts");

/** The font of the wordmark. */
export const logoFont = async () => ({
  name: "Baumans",
  data: await readFile(join(folder(), "Baumans-Regular.ttf")),
  weight: 400 as const,
  style: "normal" as const,
});

/** The site's text font, in the two weights pictures use. */
export const textFonts = () =>
  Promise.all(
    (
      [
        ["IBMPlexSans-Regular.ttf", 400],
        ["IBMPlexSans-SemiBold.ttf", 600],
      ] as const
    ).map(async ([file, weight]) => ({
      name: "IBM Plex Sans",
      data: await readFile(join(folder(), file)),
      weight,
      style: "normal" as const,
    }))
  );
