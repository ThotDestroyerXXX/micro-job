// Shared with the page, which reads the wanted tab from the address
export const ADMIN_TABS = [
  "reports",
  "appeals",
  "members",
  "jobs",
  "log",
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];
