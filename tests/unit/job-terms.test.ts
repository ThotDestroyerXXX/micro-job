import { describe, expect, it } from "vitest";
import { changedTerms, JobTerms } from "@/modules/job/utils/job-terms";
import { getJobStatus } from "@/modules/job/utils/job-status";

const terms: JobTerms = {
  job_type: "One-time",
  pay_amount: 30,
  pay_type: "Hourly",
  preferred_payment_method: "Cash",
  start_date: "2030-01-01",
  end_date: "2030-01-02",
  schedule: [
    { day: "Monday", start_time: "09:00:00", end_time: "10:00:00" },
    { day: "Friday", start_time: "09:00", end_time: "10:00" },
  ],
  location_type: "on-site",
  address: "1 Main Street",
  area: "Centre",
  latitude: 1.5,
  longitude: 2.5,
};

describe("changed terms", () => {
  it("ignores differences in how the same terms are written", () => {
    expect(
      changedTerms(terms, {
        ...terms,
        latitude: 1.5000000001,
        schedule: [
          { day: "Friday", start_time: "09:00", end_time: "10:00" },
          { day: "Monday", start_time: "09:00", end_time: "10:00" },
        ],
      })
    ).toEqual([]);
  });

  it("names what changed", () => {
    expect(changedTerms(terms, { ...terms, pay_amount: 31 })).toEqual(["pay"]);
    expect(
      changedTerms(terms, { ...terms, end_date: "2030-01-03", address: "2" })
    ).toEqual(["dates", "location"]);
    expect(changedTerms(terms, { ...terms, schedule: [] })).toEqual([
      "schedule",
    ]);
  });
});

describe("the state of a posted job", () => {
  const status = (
    expires: string,
    end: string,
    accepted: number,
    open: boolean
  ) => getJobStatus(expires, end, accepted, open).status;

  it("shows a job its owner closed as closed", () => {
    expect(status("2999-01-01", "2999-01-02", 0, false)).toBe("closed");
    expect(status("2000-01-01", "2999-01-02", 1, false)).toBe("closed");
  });

  it("shows finished work as completed even when closed", () => {
    expect(status("2999-01-01", "2000-01-02", 1, false)).toBe("completed");
  });
});
