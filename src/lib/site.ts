/** What the site is called and where it lives. */

export const SITE_NAME = "MicroJob";
/** The site's green, for pictures and emails; pages use `--primary` */
export const BRAND_COLOR = "#1f6b45";
export const SITE_TAGLINE = "Small and local jobs near you";
export const SITE_DESCRIPTION =
  "Find small jobs near you, or hire someone local to help with a task.";

/** The public address of the site, without a trailing slash. Server only. */
export const siteOrigin = () =>
  (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
