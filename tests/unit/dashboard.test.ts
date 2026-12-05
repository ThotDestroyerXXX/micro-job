import { describe, expect, it } from "vitest";
import type { EngagementRecord } from "@/modules/application/utils/engagement";
import {
  Action,
  sortActions,
  WorkRow,
  workActions,
} from "@/modules/dashboard/utils/actions";
import {
  earningsSummary,
  factsLine,
  recommendationReason,
} from "@/modules/dashboard/utils/text";
import { nextWork, workDates } from "@/modules/dashboard/utils/work-dates";

// 2030-01-07 is a Monday
const now = new Date("2030-01-10T12:00:00Z");
const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);

const record = (values: Partial<EngagementRecord> = {}): EngagementRecord => ({
  id: "app",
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
  ...values,
});

const row = (
  values: Partial<EngagementRecord> = {},
  more: Partial<WorkRow> = {}
): WorkRow => ({
  record: record(values),
  title: "Fence",
  startDate: "2030-01-07",
  endDate: "2030-01-08",
  payType: "Fixed Price",
  payAmount: 40,
  deleted: false,
  viewer: "worker",
  other: "Budi",
  ...more,
});

const kinds = (value: WorkRow) =>
  workActions(value, now).map((action) => action.kind);

describe("what an application asks of a side", () => {
  it("asks the other side to confirm, and nothing of the one who asked", () => {
    const asked = {
      completion_requested_by: "employer" as const,
      completion_requested_at: ago(1),
      completion_amount: "40",
    };
    expect(workActions(row(asked), now)).toMatchObject([
      { kind: "confirm", amount: 40, other: "Budi" },
    ]);
    expect(kinds(row(asked, { viewer: "employer" }))).toEqual([]);
  });

  it("asks either side to mark work done only once it is over", () => {
    expect(kinds(row())).toEqual(["finish"]);
    expect(kinds(row({}, { viewer: "employer" }))).toEqual(["finish"]);
    expect(kinds(row({}, { endDate: "2030-01-20" }))).toEqual([]);
    expect(kinds(row({ status: "applied" }))).toEqual([]);
  });

  it("asks for a review while it can be written, and the worker about pay", () => {
    const done = { status: "completed", completed_at: ago(3) };
    expect(kinds(row(done))).toEqual(["review", "payment"]);
    expect(kinds(row(done, { viewer: "employer" }))).toEqual(["review"]);
    expect(
      kinds(row({ ...done, worker_rating: 5, payment_received_at: ago(1) }))
    ).toEqual([]);
    expect(kinds(row({ ...done, completed_at: ago(20) }))).toEqual(["payment"]);
  });

  it("keeps only the pay of a job that is gone", () => {
    const done = { status: "completed", completed_at: ago(3) };
    expect(kinds(row(done, { deleted: true }))).toEqual(["payment"]);
    expect(kinds(row({}, { deleted: true }))).toEqual([]);
  });

  it("never passes on a hidden review", () => {
    const actions = workActions(
      row({
        status: "completed",
        completed_at: ago(3),
        employer_rating: 1,
        employer_review: "Unrepeatable",
      }),
      now
    );
    expect(JSON.stringify(actions)).not.toContain("Unrepeatable");
  });

  it("puts what runs out first", () => {
    const base = { applicationId: "a", title: "t", other: "o" };
    const list: Action[] = [
      { kind: "payment", ...base, amount: 1, completedAt: ago(1) },
      { kind: "message", ...base, count: 1, preview: "", sentAt: ago(2) },
      { kind: "review", ...base, closesAt: ago(-2) },
      {
        kind: "applicants",
        jobId: "later",
        title: "t",
        count: 1,
        deadline: "2030-02-01",
      },
      { kind: "confirm", ...base, amount: 1, hours: null, standsAt: ago(-1) },
      {
        kind: "applicants",
        jobId: "sooner",
        title: "t",
        count: 1,
        deadline: "2030-01-12",
      },
    ];
    expect(
      sortActions(list).map((item) =>
        item.kind === "applicants" ? item.jobId : item.kind
      )
    ).toEqual(["confirm", "sooner", "later", "message", "review", "payment"]);
  });
});

describe("the days of accepted work", () => {
  const job = (more: object = {}) => ({
    job_type: "One-time",
    start_date: "2030-01-07",
    end_date: "2030-01-09",
    schedule: [],
    ...more,
  });
  const recurring = job({
    job_type: "Recurring",
    end_date: "2030-01-22",
    schedule: [
      { day: "Monday", startTime: "08:00" },
      { day: "Friday", startTime: "15:00" },
    ],
  });

  it("are all the days between the dates", () => {
    expect(workDates(job())).toEqual([
      "2030-01-07",
      "2030-01-08",
      "2030-01-09",
    ]);
    expect(workDates(job(), "2030-01-09")).toEqual(["2030-01-09"]);
    expect(workDates(job(), "2030-01-10")).toEqual([]);
    expect(workDates(job({ end_date: null }))).toEqual(["2030-01-07"]);
    expect(workDates(job({ start_date: null }))).toEqual([]);
  });

  it("are only the scheduled weekdays of a recurring job", () => {
    expect(workDates(recurring)).toEqual([
      "2030-01-07",
      "2030-01-11",
      "2030-01-14",
      "2030-01-18",
      "2030-01-21",
    ]);
  });

  it("are not followed for more than a year", () => {
    expect(workDates(job({ end_date: "2040-01-01" }))).toHaveLength(366);
  });

  it("give the next day with its own starting time", () => {
    expect(nextWork(recurring, now)).toEqual({
      date: "2030-01-11",
      time: "15:00",
    });
    expect(nextWork(job(), now)).toEqual({ date: null, time: null });
    // Early on the 10th UTC, the 9th has not ended everywhere
    expect(nextWork(job(), new Date("2030-01-10T03:00:00Z")).date).toBe(
      "2030-01-09"
    );
  });
});

describe("the dashboard's sentences", () => {
  const suggested = {
    matchedSkills: 2,
    requiredSkills: 3,
    distanceKm: 4,
    remote: false,
    fits: true,
  };

  it("say why a job is suggested", () => {
    expect(recommendationReason(suggested, "km")).toBe(
      "2 of 3 skills · 4.0 km away · fits your free days"
    );
    expect(
      recommendationReason(
        { ...suggested, matchedSkills: 0, remote: true, fits: false },
        "km"
      )
    ).toBe("Remote");
    expect(
      recommendationReason(
        { ...suggested, matchedSkills: 0, distanceKm: null, fits: false },
        "km"
      )
    ).toBe("Recently posted");
  });

  it("sum up what waits and what comes next", () => {
    expect(factsLine(0, null)).toBe("Nothing needs you · no work scheduled");
    expect(factsLine(1, { date: "2030-01-07", time: "08:00" })).toBe(
      "1 thing needs you · next work Mon, Jan 7 at 08:00"
    );
    expect(factsLine(3, { date: "2030-01-07", time: null })).toBe(
      "3 things need you · next work Mon, Jan 7"
    );
  });

  it("add up this month and what is unpaid", () => {
    const months = [
      { month: "2030-01", total: 50, received: 20 },
      { month: "2029-12", total: 30.1, received: 0 },
    ];
    expect(earningsSummary(months, now)).toEqual({
      thisMonth: 50,
      unpaid: 60.1,
    });
    expect(earningsSummary([], now)).toEqual({ thisMonth: 0, unpaid: 0 });
  });
});
