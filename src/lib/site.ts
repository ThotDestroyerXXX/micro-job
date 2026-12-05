/** What the site is called and where it lives. */

export const SITE_NAME = "MicroJob";
export const SITE_TAGLINE = "Small and local jobs near you";
export const SITE_DESCRIPTION =
  "Find small jobs near you, or hire someone local to help with a task.";

/** The public address of the site, without a trailing slash. Server only. */
export const siteOrigin = () =>
  (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
