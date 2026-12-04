import { JOB_TYPES, LOCATION_TYPES, JOB_CATEGORIES } from "@/db/enums";
import { PAY_FILTER_MAX } from "@/constant";
import { MY_LEVELS, MyLevel } from "../utils/availability";
import {
  DEFAULT_RADIUS,
  DistanceUnit,
  RADIUS_OPTIONS,
  roundCoordinate,
  toKilometres,
} from "@/lib/geo";
import { z } from "zod";

export const JOB_PAGE_SIZE = 12;

export const SORT_VALUES = [
  "relevance",
  "newest",
  "highest-pay",
  "nearest",
  "deadline",
] as const;

export const jobListSchema = z.object({
  /** Keywords */
  q: z.string().trim().max(100).optional(),
  category: z.enum(JOB_CATEGORIES).optional(),
  jobType: z.enum(JOB_TYPES).optional(),
  locationType: z.enum(LOCATION_TYPES).optional(),
  minPay: z.number().min(0).optional(),
  maxPay: z.number().min(0).optional(),
  /** The searcher's experience: jobs asking more are left out */
  level: z.enum(MY_LEVELS).optional(),
  /** Only jobs on days the signed-in searcher is free */
  fitsMe: z.boolean().optional(),
  /** Where the visitor is looking from */
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  radiusKm: z.number().positive().max(500).optional(),
  includeRemote: z.boolean().optional(),
  sort: z.enum(SORT_VALUES).default("newest"),
  limit: z.number().int().min(1).max(50).default(JOB_PAGE_SIZE),
  /** How many jobs to skip: the position of the requested page */
  cursor: z.number().int().min(0).nullish(),
});

export type JobListInput = z.infer<typeof jobListSchema>;
export type JobSort = (typeof SORT_VALUES)[number];

/** Shared by the server prefetch and the browser query. */
export const jobListPaging = {
  getNextPageParam: (lastPage: { nextCursor: number | null }) =>
    lastPage.nextCursor,
};

export interface JobListFilters {
  q: string;
  /** Name of the chosen place, for display */
  place: string;
  latitude: number | null;
  longitude: number | null;
  /** In the visitor's unit */
  radius: number;
  includeRemote: boolean;
  category: string;
  jobType: string;
  locationType: string;
  level: string;
  fitsMe: boolean;
  payRange: [number, number];
  /** Null until the visitor picks an order */
  sort: JobSort | null;
}

export const DEFAULT_JOB_FILTERS: JobListFilters = {
  q: "",
  place: "",
  latitude: null,
  longitude: null,
  radius: DEFAULT_RADIUS,
  includeRemote: false,
  category: "All Categories",
  jobType: "All Types",
  locationType: "All Locations",
  level: "Any Experience",
  fitsMe: false,
  payRange: [0, PAY_FILTER_MAX],
  sort: null,
};

export const hasPlace = (filters: JobListFilters) =>
  filters.latitude !== null && filters.longitude !== null;

/** The chosen order, or the most useful one for what was searched. */
export function effectiveSort(filters: JobListFilters): JobSort {
  const { sort, q } = filters;
  const usable =
    sort !== null &&
    (sort !== "relevance" || !!q) &&
    (sort !== "nearest" || hasPlace(filters));
  if (usable) return sort;
  if (q) return "relevance";
  return hasPlace(filters) ? "nearest" : "newest";
}

/**
 * Turns the filters into the API input. Untouched filters are left out, so the
 * server prefetch and the browser share one cache entry.
 */
export function toJobListInput(filters: JobListFilters, unit: DistanceUnit) {
  const [minPay, maxPay] = filters.payRange;
  const chosen = <T extends string>(value: string, all: string) =>
    value === all ? undefined : (value as T);
  const located = hasPlace(filters);

  return {
    sort: effectiveSort(filters),
    limit: JOB_PAGE_SIZE,
    q: filters.q.trim() || undefined,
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
    level: chosen<MyLevel>(filters.level, DEFAULT_JOB_FILTERS.level),
    fitsMe: filters.fitsMe ? true : undefined,
    minPay: minPay > 0 ? minPay : undefined,
    // The top of the slider means there is no upper limit
    maxPay: maxPay < PAY_FILTER_MAX ? maxPay : undefined,
    latitude: located ? filters.latitude! : undefined,
    longitude: located ? filters.longitude! : undefined,
    radiusKm: located ? toKilometres(filters.radius, unit) : undefined,
    includeRemote: located && filters.includeRemote ? true : undefined,
  };
}

// ---- The filters live in the page address, so a search can be shared

type Params = Pick<URLSearchParams, "get">;

const oneOf = (value: string | null, allowed: readonly string[]) =>
  value && allowed.includes(value) ? value : null;

const numberIn = (value: string | null, min: number, max: number) => {
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max
    ? parsed
    : null;
};

/** Reads filters from the address. Anything invalid falls back to default. */
export function parseJobFilters(params: Params): JobListFilters {
  const defaults = DEFAULT_JOB_FILTERS;
  const latitude = numberIn(params.get("lat"), -90, 90);
  const longitude = numberIn(params.get("lon"), -180, 180);
  const located = latitude !== null && longitude !== null;
  const radius = Number(params.get("radius"));

  return {
    q: (params.get("q") ?? "").slice(0, 100),
    place: located ? (params.get("place") ?? "").slice(0, 200) : "",
    latitude: located ? latitude : null,
    longitude: located ? longitude : null,
    radius: (RADIUS_OPTIONS as readonly number[]).includes(radius)
      ? radius
      : defaults.radius,
    includeRemote: params.get("remote") === "1",
    category:
      oneOf(params.get("category"), JOB_CATEGORIES) ?? defaults.category,
    jobType: oneOf(params.get("type"), JOB_TYPES) ?? defaults.jobType,
    locationType:
      oneOf(params.get("work"), LOCATION_TYPES) ?? defaults.locationType,
    level: oneOf(params.get("level"), MY_LEVELS) ?? defaults.level,
    fitsMe: params.get("fits") === "1",
    payRange: [
      numberIn(params.get("min"), 0, PAY_FILTER_MAX) ?? 0,
      numberIn(params.get("max"), 0, PAY_FILTER_MAX) ?? PAY_FILTER_MAX,
    ],
    sort: oneOf(params.get("sort"), SORT_VALUES) as JobSort | null,
  };
}

/** The address of the job list showing these filters. */
export function jobSearchHref(changes: Partial<JobListFilters> = {}) {
  const filters = { ...DEFAULT_JOB_FILTERS, ...changes };
  const params = new URLSearchParams();
  const set = (key: string, value: string | number, fallback?: unknown) => {
    if (value !== "" && value !== fallback) params.set(key, String(value));
  };

  set("q", filters.q.trim());
  if (hasPlace(filters)) {
    set("place", filters.place);
    // Rounded, so that an address bar never holds a visitor's exact position
    set("lat", roundCoordinate(filters.latitude!));
    set("lon", roundCoordinate(filters.longitude!));
    set("radius", filters.radius, DEFAULT_JOB_FILTERS.radius);
    if (filters.includeRemote) set("remote", 1);
  }
  set("category", filters.category, DEFAULT_JOB_FILTERS.category);
  set("type", filters.jobType, DEFAULT_JOB_FILTERS.jobType);
  set("work", filters.locationType, DEFAULT_JOB_FILTERS.locationType);
  set("level", filters.level, DEFAULT_JOB_FILTERS.level);
  if (filters.fitsMe) set("fits", 1);
  set("min", filters.payRange[0], 0);
  set("max", filters.payRange[1], PAY_FILTER_MAX);
  set("sort", filters.sort ?? "");

  const query = params.toString();
  return query ? `/job?${query}` : "/job";
}
