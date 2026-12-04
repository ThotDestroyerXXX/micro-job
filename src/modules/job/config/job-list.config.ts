import { JOB_TYPES, LOCATION_TYPES, JOB_CATEGORIES } from "@/db/enums";
import { PAY_FILTER_MAX } from "@/constant";
import { z } from "zod";

export const JOB_PAGE_SIZE = 12;

export const jobListSchema = z.object({
  category: z.enum(JOB_CATEGORIES).optional(),
  jobType: z.enum(JOB_TYPES).optional(),
  locationType: z.enum(LOCATION_TYPES).optional(),
  minPay: z.number().min(0).optional(),
  maxPay: z.number().min(0).optional(),
  sort: z
    .enum(["newest", "highest-pay", "nearest", "deadline"])
    .default("newest"),
  limit: z.number().int().min(1).max(50).default(JOB_PAGE_SIZE),
  /** How many jobs to skip: the position of the requested page */
  cursor: z.number().int().min(0).nullish(),
});

/** Shared by the server prefetch and the browser query. */
export const jobListPaging = {
  getNextPageParam: (lastPage: { nextCursor: number | null }) =>
    lastPage.nextCursor,
};

export type JobSort = z.infer<typeof jobListSchema>["sort"];

export interface JobListFilters {
  category: string;
  jobType: string;
  locationType: string;
  payRange: [number, number];
  sort: JobSort;
}

export const DEFAULT_JOB_FILTERS: JobListFilters = {
  category: "All Categories",
  jobType: "All Types",
  locationType: "All Locations",
  payRange: [0, PAY_FILTER_MAX],
  sort: "newest",
};

/**
 * Turns the filter controls into the API input. Untouched filters are left out,
 * so the server prefetch and the browser share one cache entry.
 */
export function toJobListInput(filters: JobListFilters) {
  const [minPay, maxPay] = filters.payRange;
  const chosen = <T extends string>(value: string, all: string) =>
    value === all ? undefined : (value as T);

  return {
    sort: filters.sort,
    limit: JOB_PAGE_SIZE,
    category: chosen<(typeof JOB_CATEGORIES)[number]>(
      filters.category,
      DEFAULT_JOB_FILTERS.category
    ),
    jobType: chosen<(typeof JOB_TYPES)[number]>(
      filters.jobType,
      DEFAULT_JOB_FILTERS.jobType
    ),
    locationType: chosen<(typeof LOCATION_TYPES)[number]>(
      filters.locationType,
      DEFAULT_JOB_FILTERS.locationType
    ),
    minPay: minPay > 0 ? minPay : undefined,
    // The top of the slider means there is no upper limit
    maxPay: maxPay < PAY_FILTER_MAX ? maxPay : undefined,
  };
}
