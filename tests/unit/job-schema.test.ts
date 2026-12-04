import { describe, expect, it } from "vitest";
import { jobInputSchema } from "@/modules/job/config/job.config";

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000);

const validJob = {
  title: "Walk a dog",
  category: "Pet Care",
  job_type: "One-time",
  short_description: "Walk a friendly dog",
  description: "Walk a friendly dog around the park for an hour.",
  location_type: "remote",
  start_date: inDays(2),
  end_date: inDays(3),
  schedule: [{ day: "Monday", start_time: "09:00", end_time: "17:00" }],
  required_skills: [],
  experience_level: "Any Level",
  pay_amount: 20,
  pay_type: "Hourly",
  preferred_payment_method: "Cash",
  workers_needed: 1,
  is_visible: true,
  expires_at: inDays(5),
  is_active: true,
  image: "dog.png",
};

const messages = (input: unknown) =>
  jobInputSchema.safeParse(input).error?.issues.map((issue) => issue.message) ??
  [];

describe("job input schema", () => {
  it("accepts a valid job with an image file name", () => {
    expect(messages(validJob)).toEqual([]);
  });

  it("rejects an end date before the start date", () => {
    expect(messages({ ...validJob, end_date: inDays(1) })).toContain(
      "Start date must be before or the same as end date"
    );
  });

  it("rejects a deadline in the past", () => {
    expect(messages({ ...validJob, expires_at: inDays(-3) })).toContain(
      "Expiration date must be in the future"
    );
  });

  it("requires a schedule with a valid time range", () => {
    expect(messages({ ...validJob, schedule: [] })).toContain(
      "At least one schedule entry is required"
    );
    const reversed = [{ day: "Monday", start_time: "17:00", end_time: "09:00" }];
    expect(messages({ ...validJob, schedule: reversed })).toContain(
      "Start time must be before end time"
    );
  });
});
