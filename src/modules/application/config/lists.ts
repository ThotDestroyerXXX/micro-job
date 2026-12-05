/** The tabs of "My Applications", and the page sizes of lists about work. */

export const APPLICATION_TABS = [
  { id: "all", label: "All", statuses: null },
  { id: "pending", label: "Pending", statuses: ["applied"] },
  { id: "accepted", label: "Accepted", statuses: ["accepted"] },
  { id: "completed", label: "Completed", statuses: ["completed"] },
  {
    id: "closed",
    label: "Closed",
    statuses: ["rejected", "withdrawn", "cancelled"],
  },
] as const;

export const APPLICATION_TAB_IDS = APPLICATION_TABS.map((tab) => tab.id) as [
  (typeof APPLICATION_TABS)[number]["id"],
  ...(typeof APPLICATION_TABS)[number]["id"][],
];
export type ApplicationTab = (typeof APPLICATION_TAB_IDS)[number];

/** Reviews shown on a profile before "Load More". */
export const REVIEWS_PER_PAGE = 10;
