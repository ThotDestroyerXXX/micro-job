import { describe, expect, it } from "vitest";
import {
  DEFAULT_JOB_FILTERS,
  effectiveSort,
  jobListSchema,
  jobSearchHref,
  parseJobFilters,
  toJobListInput,
} from "@/modules/job/config/job-list.config";

const read = (href: string) =>
  parseJobFilters(new URL(href, "http://localhost").searchParams);

describe("search kept in the address", () => {
  it("is plain /job when nothing is chosen", () => {
    expect(jobSearchHref()).toBe("/job");
    expect(read("/job")).toEqual(DEFAULT_JOB_FILTERS);
  });

  it("survives a round trip", () => {
    const filters = {
      ...DEFAULT_JOB_FILTERS,
      q: "lawn mowing",
      place: "Dago, Bandung",
      latitude: -6.89,
      longitude: 107.61,
      radius: 10,
      includeRemote: true,
      category: "Pet Care",
      jobType: "One-time",
      locationType: "on-site",
      payRange: [20, 500] as [number, number],
      sort: "highest-pay" as const,
    };
    expect(read(jobSearchHref(filters))).toEqual(filters);
  });

  it("never holds a precise position", () => {
    const href = jobSearchHref({ latitude: -6.885123, longitude: 107.613789 });
    expect(href).toBe("/job?lat=-6.89&lon=107.61");
  });

  it("ignores values it does not understand", () => {
    expect(
      read("/job?lat=999&lon=1&radius=7&category=Nope&sort=random&min=-5")
    ).toEqual(DEFAULT_JOB_FILTERS);
  });

  it("picks the most useful order", () => {
    const located = { latitude: 1, longitude: 2 };
    const order = (changes: object) =>
      effectiveSort({ ...DEFAULT_JOB_FILTERS, ...changes });
    expect(order({})).toBe("newest");
    expect(order({ q: "dog" })).toBe("relevance");
    expect(order(located)).toBe("nearest");
    expect(order({ q: "dog", ...located })).toBe("relevance");
    // An order that needs something no longer there is dropped
    expect(order({ sort: "nearest" })).toBe("newest");
    expect(order({ sort: "relevance" })).toBe("newest");
  });

  it("sends the radius to the API in kilometres", () => {
    const input = toJobListInput(
      { ...DEFAULT_JOB_FILTERS, latitude: 1, longitude: 2, radius: 10 },
      "mi"
    );
    expect(input.radiusKm).toBeCloseTo(16.09, 2);
    expect(jobListSchema.safeParse(input).success).toBe(true);
  });
});
