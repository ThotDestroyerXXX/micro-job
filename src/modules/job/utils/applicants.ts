/** How the applicants of a job are sorted into tabs. No database here. */
import { FILLED_STATUSES } from "./application-rules";

export const APPLICANT_TABS = [
  { id: "waiting", label: "Waiting", statuses: ["applied"] },
  { id: "accepted", label: "Accepted", statuses: FILLED_STATUSES },
  { id: "all", label: "All", statuses: null },
] as const;
export type ApplicantTab = (typeof APPLICANT_TABS)[number]["id"];

export interface Applying {
  application: { id: string; status: string | null };
  engagement: { request: { mine: boolean } | null };
}

/** The worker says the work is done, and the owner has not answered. */
export const asksOwner = ({ engagement }: Applying) =>
  !!engagement.request && !engagement.request.mine;

export function applicantsIn<Item extends Applying>(
  items: Item[],
  tab: ApplicantTab
) {
  const statuses: readonly string[] | null = APPLICANT_TABS.find(
    (item) => item.id === tab
  )!.statuses;
  return statuses
    ? items.filter((item) => statuses.includes(item.application.status ?? ""))
    : items;
}

const holds = (items: Applying[], tab: ApplicantTab) =>
  applicantsIn(items, tab).length > 0;

/**
 * The tab to open with: the one of the applicant a link names, otherwise where
 * something is wanted of the owner.
 */
export function openingTab(
  items: Applying[],
  chosen: string | null
): ApplicantTab {
  const named = items.filter((item) => item.application.id === chosen);
  if (named.length > 0) {
    return holds(named, "waiting")
      ? "waiting"
      : holds(named, "accepted")
        ? "accepted"
        : "all";
  }
  if (items.some(asksOwner)) return "accepted";
  if (holds(items, "waiting")) return "waiting";
  return holds(items, "accepted") ? "accepted" : "all";
}
