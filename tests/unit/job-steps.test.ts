import { addDays, startOfToday } from "date-fns";
import { describe, expect, it } from "vitest";
import { jobSchema } from "@/modules/job/config/job.config";
import { emptyJobValues } from "@/modules/job/utils/job-form";
import { firstStepWithError, JOB_STEPS } from "@/modules/job/utils/job-steps";

const titles = JOB_STEPS.map((step) => step.title);

describe("the steps of posting a job", () => {
  it("hold every field of the form exactly once", () => {
    const held = JOB_STEPS.flatMap((step) => step.fields);
    expect(new Set(held).size).toBe(held.length);
    // The place is not part of a new form until one is picked
    expect([...held].sort()).toEqual(
      [...Object.keys(emptyJobValues()), "area", "latitude", "longitude"].sort()
    );
  });

  it("lead back to the earliest step with a problem", () => {
    expect(titles[firstStepWithError(["expires_at", "schedule"])!]).toBe(
      "When and where"
    );
    expect(titles[firstStepWithError(["schedule.0.end_time"])!]).toBe(
      "When and where"
    );
    expect(firstStepWithError(["photos", "title"])).toBe(0);
    expect(firstStepWithError([])).toBeNull();
    expect(firstStepWithError(["root"])).toBeNull();
  });

  // A form being filled in has later parts still empty or wrong. Rules about
  // several fields must speak up on their own step all the same
  it("check rules across fields while later parts are unfinished", () => {
    const paths = (change: object) =>
      jobSchema
        .safeParse({ ...emptyJobValues(), ...change })
        .error!.issues.map((issue) => issue.path.join("."));

    expect(paths({ location_type: "on-site" })).toEqual(
      expect.arrayContaining(["title", "schedule", "address", "area"])
    );
    expect(paths({ start_date: addDays(startOfToday(), 3) })).toContain(
      "end_date"
    );
    expect(paths({ expires_at: addDays(startOfToday(), -3) })).toContain(
      "expires_at"
    );
  });
});
