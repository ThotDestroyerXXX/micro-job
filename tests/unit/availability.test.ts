import { describe, expect, it } from "vitest";
import { greetingFor } from "@/modules/dashboard/utils/greeting";
import {
  DEFAULT_JOB_FILTERS,
  jobListSchema,
  jobSearchHref,
  parseJobFilters,
  toJobListInput,
} from "@/modules/job/config/job-list.config";
import {
  availabilityFit,
  describeFit,
  jobDays,
  levelsUpTo,
  weekdayOf,
} from "@/modules/job/utils/availability";
import { changedTerms, JobTerms } from "@/modules/job/utils/job-terms";

// 2030-01-07 is a Monday
const job = (start: string, end: string, type = "One-time") => ({
  job_type: type,
  start_date: start,
  end_date: end,
});

describe("the days a job takes", () => {
  it("reads weekdays from the calendar", () => {
    expect(weekdayOf("2030-01-07")).toBe("Monday");
    expect(weekdayOf("2030-01-13")).toBe("Sunday");
  });

  it("follows the dates, unless the job recurs", () => {
    expect(jobDays(job("2030-01-07", "2030-01-07"))).toEqual(["Monday"]);
    expect(jobDays(job("2030-01-12", "2030-01-14"))).toEqual([
      "Monday",
      "Saturday",
      "Sunday",
    ]);
    expect(jobDays(job("2030-01-07", "2030-03-01"))).toHaveLength(7);
    expect(
      jobDays({
        ...job("2030-01-07", "2030-03-01", "Recurring"),
        schedule: [{ day: "Friday" }, { day: "Monday" }, { day: "Friday" }],
      })
    ).toEqual(["Monday", "Friday"]);
  });

  it("cannot be said without dates or slots", () => {
    expect(jobDays({ ...job("", ""), start_date: null })).toEqual([]);
    expect(jobDays(job("2030-01-07", "2030-01-08", "Recurring"))).toEqual([]);
  });
});

describe("fitting someone's free days", () => {
  const rows = [
    { day_of_week: "Monday" as const, isBusy: false },
    { day_of_week: "Friday" as const, isBusy: true },
  ];

  it("needs every day of the job", () => {
    expect(availabilityFit(["Monday"], rows)).toMatchObject({ fits: true });
    const partly = availabilityFit(["Monday", "Friday"], rows);
    expect(partly).toEqual({ free: 1, total: 2, fits: false });
    expect(describeFit(partly)).toBe("Free 1 of 2 job days");
  });

  it("is unknown for someone who never said", () => {
    expect(availabilityFit(["Monday"], [])).toBeNull();
    expect(describeFit(null)).toBe("Availability not given");
  });
});

describe("experience and the search", () => {
  it("meets requirements up to the searcher's level", () => {
    expect(levelsUpTo("Entry Level")).toEqual(["Entry Level", "Any Level"]);
    expect(levelsUpTo("Expert")).toHaveLength(4);
  });

  it("keeps both new filters in the address", () => {
    const filters = {
      ...DEFAULT_JOB_FILTERS,
      level: "Intermediate",
      fitsMe: true,
    };
    const href = jobSearchHref(filters);
    expect(href).toBe("/job?level=Intermediate&fits=1");
    expect(
      parseJobFilters(new URL(href, "http://localhost").searchParams)
    ).toEqual(filters);
    const input = toJobListInput(filters, "km");
    expect(jobListSchema.parse(input)).toMatchObject({
      level: "Intermediate",
      fitsMe: true,
    });
    expect(toJobListInput(DEFAULT_JOB_FILTERS, "km")).toMatchObject({
      level: undefined,
      fitsMe: undefined,
    });
  });
});

describe("a weekday that only follows from the dates", () => {
  const terms: JobTerms = {
    job_type: "One-time",
    pay_amount: 30,
    pay_type: "Hourly",
    preferred_payment_method: "Cash",
    start_date: "2030-01-07",
    end_date: "2030-01-07",
    schedule: [{ day: "Friday", start_time: "09:00", end_time: "10:00" }],
    location_type: "remote",
    address: null,
    area: null,
    latitude: null,
    longitude: null,
  };
  const monday = {
    ...terms,
    schedule: [{ day: "Monday", start_time: "09:00", end_time: "10:00" }],
  };

  it("is not a change of terms", () => {
    expect(changedTerms(terms, monday)).toEqual([]);
  });

  it("is one when the job recurs", () => {
    const recurring = { job_type: "Recurring" };
    expect(
      changedTerms({ ...terms, ...recurring }, { ...monday, ...recurring })
    ).toEqual(["schedule"]);
  });
});

describe("the greeting", () => {
  it("follows the hour", () => {
    expect([0, 11, 12, 17, 18, 23].map(greetingFor)).toEqual([
      "Good morning",
      "Good morning",
      "Good afternoon",
      "Good afternoon",
      "Good evening",
      "Good evening",
    ]);
  });
});
