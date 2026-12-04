import { describe, expect, it } from "vitest";
import {
  completionAmount,
  completionStandsAt,
  describeEngagement,
  EngagementRecord,
  hasStarted,
  monthlyTotals,
} from "@/modules/application/utils/engagement";

const at = (text: string) => new Date(text);

const record: EngagementRecord = {
  id: "a",
  status: "accepted",
  completion_requested_by: null,
  completion_requested_at: null,
  completion_hours: null,
  completion_amount: null,
  dispute_reason: null,
  completed_at: null,
  cancelled_by: null,
  cancel_reason: null,
  employer_rating: null,
  employer_review: null,
  worker_rating: null,
  worker_review: null,
  employer_review_removed_at: null,
  worker_review_removed_at: null,
  payment_received_at: null,
};

describe("the completion timer", () => {
  it("runs from the request when the work is already over", () => {
    expect(
      completionStandsAt(at("2030-01-20T08:00:00Z"), "2030-01-10")
    ).toEqual(at("2030-01-27T08:00:00Z"));
  });

  it("waits for the end date to be over everywhere", () => {
    expect(
      completionStandsAt(at("2030-01-01T08:00:00Z"), "2030-01-10")
    ).toEqual(at("2030-01-18T12:00:00Z"));
  });

  it("allows marking done once the start date has begun somewhere", () => {
    expect(hasStarted("2030-01-10", at("2030-01-09T09:59:00Z"))).toBe(false);
    expect(hasStarted("2030-01-10", at("2030-01-09T10:00:00Z"))).toBe(true);
  });
});

describe("what finished work is worth", () => {
  it("multiplies hours for hourly pay", () => {
    expect(completionAmount("Hourly", 12.5, { hours: 3.5 })).toEqual({
      hours: 3.5,
      amount: 43.75,
    });
    expect(completionAmount("Hourly", 12.5, { amount: 99 })).toHaveProperty(
      "problem"
    );
  });

  it("starts from the posted amount otherwise", () => {
    expect(completionAmount("Fixed Price", 80, {})).toEqual({
      hours: null,
      amount: 80,
    });
    expect(completionAmount("Commission-based", 80, { amount: 120 })).toEqual({
      hours: null,
      amount: 120,
    });
  });
});

describe("what each side sees", () => {
  const view = (
    changes: Partial<EngagementRecord>,
    viewer: "worker" | "employer",
    now = "2030-02-01T00:00:00Z"
  ) =>
    describeEngagement(
      { ...record, ...changes },
      "2030-01-01",
      "2030-01-02",
      viewer,
      at(now)
    );

  it("lets only the other side answer a completion request", () => {
    const asked = {
      completion_requested_by: "worker" as const,
      completion_requested_at: at("2030-01-30T00:00:00Z"),
      completion_amount: "40.00",
    };
    expect(view(asked, "worker").request?.mine).toBe(true);
    expect(view(asked, "employer").request).toMatchObject({
      mine: false,
      amount: 40,
    });
    for (const side of ["worker", "employer"] as const) {
      expect(view(asked, side)).toMatchObject({
        canRequest: false,
        canCancel: false,
      });
    }
  });

  const done = {
    status: "completed",
    completed_at: at("2030-01-25T00:00:00Z"),
    employer_rating: 2,
    employer_review: "Secret words",
  };

  it("keeps a lone review hidden while the window is open", () => {
    const worker = view(done, "worker");
    expect(worker.reviews).toMatchObject({
      theirs: null,
      theirsHidden: true,
      canWrite: true,
    });
    expect(JSON.stringify(worker)).not.toContain("Secret words");
    expect(view(done, "employer").reviews).toMatchObject({
      mine: { rating: 2 },
      canWrite: false,
    });
  });

  it("reveals both once both have written", () => {
    const both = { ...done, worker_rating: 5, worker_review: "Great" };
    expect(view(both, "worker").reviews?.theirs).toEqual({
      rating: 2,
      text: "Secret words",
    });
    expect(view(both, "employer").reviews?.theirs?.rating).toBe(5);
  });

  it("reveals and closes after 14 days", () => {
    const later = view(done, "worker", "2030-02-08T00:00:00Z");
    expect(later.reviews).toMatchObject({
      theirs: { rating: 2 },
      canWrite: false,
      theirsHidden: false,
    });
  });
});

describe("monthly totals", () => {
  it("adds up each month, newest first", () => {
    const earning = (day: string, amount: number, received: boolean) => ({
      completedAt: at(day),
      amount,
      received,
    });
    expect(
      monthlyTotals([
        earning("2030-01-31T23:00:00Z", 0.1, true),
        earning("2030-02-01T01:00:00Z", 50, false),
        earning("2030-01-02T00:00:00Z", 0.2, false),
      ])
    ).toEqual([
      { month: "2030-02", jobs: 1, total: 50, received: 0 },
      { month: "2030-01", jobs: 2, total: 0.3, received: 0.1 },
    ]);
  });
});
