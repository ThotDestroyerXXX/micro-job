/**
 * Classes that turn a table into a stack of labelled rows on narrow screens,
 * without drawing it twice. A cell names itself with `data-label`.
 */
export const STACKED = {
  table: "max-md:block",
  header: "max-md:sr-only",
  body: "max-md:block",
  row: "max-md:flex max-md:flex-col max-md:gap-1.5 max-md:p-3",
  /** The first cell, which says what the row is */
  lead: "whitespace-normal max-md:block max-md:p-0",
  cell: "max-md:flex max-md:items-center max-md:justify-between max-md:gap-3 max-md:p-0 max-md:before:text-muted-foreground max-md:before:content-[attr(data-label)]",
  /** For long text: its label goes above it */
  block:
    "whitespace-normal break-words max-md:block max-md:p-0 max-md:before:block max-md:before:text-muted-foreground max-md:before:content-[attr(data-label)]",
};
