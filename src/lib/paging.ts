/**
 * Lists that are read a page at a time. A page is asked for by how many items
 * come before it. No database here: pages and server share it.
 */
import { z } from "zod";

export const PAGE_SIZE = 20;

export const cursorSchema = z.number().int().min(0).max(100_000).nullish();

/** For `useInfiniteQuery`. */
export const offsetPaging = {
  getNextPageParam: (lastPage: { nextCursor: number | null }) =>
    lastPage.nextCursor,
};

/**
 * Turns rows into a page. Ask the database for `size + 1` rows: the extra one
 * only shows that there is more.
 */
export function toPage<Row>(rows: Row[], offset: number, size = PAGE_SIZE) {
  return {
    items: rows.slice(0, size),
    nextCursor: rows.length > size ? offset + size : null,
  };
}
