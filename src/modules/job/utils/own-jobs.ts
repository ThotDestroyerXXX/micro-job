/** The list of a member's own jobs: its tabs and order. No database here. */
import { getJobStatus } from "./job-status";

export const OWN_TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Open" },
  { id: "closed", label: "Closed" },
  { id: "completed", label: "Completed" },
  { id: "expired", label: "Expired" },
] as const;
export type OwnTab = (typeof OWN_TABS)[number]["id"];

export const OWN_SORTS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "applications", label: "Most applications" },
  { id: "pay", label: "Highest pay" },
] as const;
export type OwnSort = (typeof OWN_SORTS)[number]["id"];

export interface OwnJob {
  title: string | null;
  category: string | null;
  pay_amount: string | null;
  createdAt: Date | null;
  expires_at: string | null;
  end_date: string | null;
  is_active: boolean | null;
  acceptedCount: number;
  workingCount: number;
  applicationCount: number;
}

export const statusOf = (job: OwnJob) =>
  getJobStatus(
    job.expires_at,
    job.end_date,
    job.acceptedCount,
    job.is_active,
    job.workingCount
  ).status;

const time = (job: OwnJob) => job.createdAt?.getTime() ?? 0;

const ORDERS: Record<OwnSort, (a: OwnJob, b: OwnJob) => number> = {
  newest: (a, b) => time(b) - time(a),
  oldest: (a, b) => time(a) - time(b),
  applications: (a, b) => b.applicationCount - a.applicationCount,
  pay: (a, b) => Number(b.pay_amount ?? 0) - Number(a.pay_amount ?? 0),
};

export function shownJobs<Job extends OwnJob>(
  jobs: Job[],
  {
    tab,
    words,
    category,
    sort,
  }: {
    tab: OwnTab;
    words: string;
    category: string | null;
    sort: OwnSort;
  }
) {
  const sought = words.trim().toLowerCase();
  return jobs
    .filter(
      (job) =>
        (tab === "all" || statusOf(job) === tab) &&
        (!category || job.category === category) &&
        (!sought || !!job.title?.toLowerCase().includes(sought))
    )
    .sort(ORDERS[sort]);
}
