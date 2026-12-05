import type { Metadata } from "next";

/** For pages that search engines must not list. */
export const unlisted = (title: string): Metadata => ({
  title,
  robots: { index: false, follow: false },
});

/** For public pages, each with one address of its own. */
export const listed = (
  title: string,
  description: string,
  path: string
): Metadata => ({
  title,
  description,
  alternates: { canonical: path },
});
