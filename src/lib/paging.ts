/**
 * Lists that are read a page at a time. A page is asked for by how many items
 * come before it. No database here: pages and server share it.
 */
import { z } from "zod";

export const PAGE_SIZE = 20;

export const cursorSchema = z.number().int().min(0).max(100_000).nullish();

/** For a list that takes nothing but the page. May be left out altogether. */
export const pageSchema = z.object({ cursor: cursorSchema }).prefault({});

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

/**
 * Everything loaded so far. Something new at the top of a list can push an item
 * onto two pages, so each is kept once.
 */
export function loadedItems<Item>(
  pages: { items: Item[] }[],
  keyOf: (item: Item) => string
) {
  return [
    ...new Map(
      pages.flatMap((page) => page.items).map((item) => [keyOf(item), item])
    ).values(),
  ];
}
