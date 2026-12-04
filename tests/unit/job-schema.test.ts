import { addDays, startOfToday } from "date-fns";
import { describe, expect, it } from "vitest";
import { currentDay, toDateString } from "@/lib/dates";
import {
  jobEditSchema,
  jobInputSchema,
  jobSchema,
} from "@/modules/job/config/job.config";

const inDays = (days: number) => addDays(startOfToday(), days);
const day = (days: number) => toDateString(inDays(days));

const common = {
  title: "Walk a dog",
  category: "Pet Care",
  job_type: "One-time",
  short_description: "Walk a friendly dog",
  description: "Walk a friendly dog around the park for an hour.",
  location_type: "remote",
  schedule: [{ day: "Monday", start_time: "09:00", end_time: "17:00" }],
  required_skills: [],
  experience_level: "Any Level",
  pay_amount: 20,
  pay_type: "Hourly",
  preferred_payment_method: "Cash",
  workers_needed: 1,
  is_visible: true,
  is_active: true,
};
const apiJob = {
  ...common,
  start_date: day(2),
  end_date: day(3),
  expires_at: day(5),
};
const formJob = {
  ...common,
  start_date: inDays(0),
  end_date: inDays(0),
  expires_at: inDays(0),
  photos: [],
};

const messages = (
  schema: typeof jobInputSchema | typeof jobSchema,
  input: unknown
) => schema.safeParse(input).error?.issues.map((issue) => issue.message) ?? [];

describe("job API schema", () => {
  const check = (changes: object) =>
    messages(jobInputSchema, { ...apiJob, ...changes });

  it("accepts calendar days written as text", () => {
    expect(check({})).toEqual([]);
    expect(check({ expires_at: currentDay() })).toEqual([]);
  });

  it("rejects an end date before the start date", () => {
    expect(check({ end_date: day(1) })).toContain(
      "Start date must be before or the same as end date"
    );
  });

  it("rejects a deadline in the past", () => {
    expect(check({ expires_at: day(-3) })).toContain(
      "Deadline cannot be in the past"
    );
  });

  it("requires an address and a picked place unless remote", () => {
    for (const location_type of ["on-site", "hybrid"]) {
      expect(check({ location_type, address: "  " })).toEqual([
        "Address is required unless remote",
        "Pick a location from the suggestions",
      ]);
      // Typed text alone has no position on the map
      expect(check({ location_type, address: "1 Main St" })).toEqual([
        "Pick a location from the suggestions",
      ]);
      expect(
        check({
          location_type,
          address: "1 Main St",
          area: "Centre, Springfield",
          latitude: 0,
          longitude: 12.5,
        })
      ).toEqual([]);
    }
  });

  it("requires a schedule with a valid time range", () => {
    expect(check({ schedule: [] })).toContain(
      "At least one schedule entry is required"
    );
    const reversed = [
      { day: "Monday", start_time: "17:00", end_time: "09:00" },
    ];
    expect(check({ schedule: reversed })).toContain(
      "Start time must be before end time"
    );
  });
});

describe("job form schema", () => {
  it("allows a job that starts and closes today", () => {
    expect(messages(jobSchema, formJob)).toEqual([]);
  });

  it("rejects yesterday as a deadline", () => {
    expect(
      messages(jobSchema, { ...formJob, expires_at: inDays(-1) })
    ).toContain("Deadline cannot be in the past");
  });
});

describe("editing a job", () => {
  const saved = { ...formJob, expires_at: inDays(-3) };
  const check = (locked: boolean, input: object) =>
    jobEditSchema({ locked, deadline: day(-3) })
      .safeParse(input)
      .error?.issues.map((issue) => issue.message) ?? [];

  it("lets a past deadline stay, but not move to another past day", () => {
    expect(check(false, saved)).toEqual([]);
    expect(check(false, { ...saved, expires_at: inDays(-1) })).toContain(
      "Deadline cannot be in the past"
    );
  });

  it("checks the terms only while they can still change", () => {
    const old = { ...saved, location_type: "on-site", schedule: [] };
    expect(check(false, old)).not.toEqual([]);
    expect(check(true, old)).toEqual([]);
  });

  it("allows at most four photos", () => {
    const photos = Array.from({ length: 5 }, (_, i) => ({ key: String(i) }));
    expect(check(false, { ...saved, photos })).toContain(
      "Too big: expected array to have <=4 items"
    );
  });
});
