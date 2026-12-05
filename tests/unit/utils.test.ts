import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatDate,
  formatDateShort,
  getExperienceLevel,
  getTimeAgo,
} from "@/lib/utils";
import {
  getApplicationLabel,
  getJobStatus,
} from "@/modules/job/utils/job-status";

describe("formatting helpers", () => {
  it("formats calendar dates without shifting the day", () => {
    expect(formatDate("2026-03-05")).toBe("March 5, 2026");
    expect(formatDateShort("2026-03-05")).toBe("Mar 5, 2026");
  });

  it("derives an experience level from skill years", () => {
    expect(getExperienceLevel([])).toBe("Beginner");
    expect(getExperienceLevel([{ name: "a", years: 2 }])).toBe("Intermediate");
    expect(getExperienceLevel([{ name: "a", years: 6 }])).toBe("Expert");
  });
});

describe("time based helpers", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("shows how long ago something happened", () => {
    expect(getTimeAgo("2026-06-15T11:30:00Z")).toBe("Just now");
    expect(getTimeAgo("2026-06-15T07:00:00Z")).toBe("5h ago");
    expect(getTimeAgo("2026-06-12T12:00:00Z")).toBe("3d ago");
  });

  it("derives a job status", () => {
    expect(getJobStatus("2026-07-01", "2026-07-02", 0)).toBe("active");
    // The deadline day itself still counts
    expect(getJobStatus("2026-06-15", "2026-07-02", 0)).toBe("active");
    expect(getJobStatus("2026-06-01", "2026-06-02", 1)).toBe("completed");
    expect(getJobStatus("2026-06-01", "2026-06-02", 0)).toBe("expired");
  });

  it("derives an application status from the job dates", () => {
    const status = (start: string, end: string) =>
      getApplicationLabel("accepted", start, end);
    expect(status("2026-07-01", "2026-07-02")).toBe("accepted");
    expect(status("2026-06-01", "2026-07-02")).toBe("in progress");
    // The dates alone never say that work is completed
    expect(status("2026-06-01", "2026-06-02")).toBe("work ended");
    expect(
      getApplicationLabel("accepted", "2026-06-01", "2026-06-02", true)
    ).toBe("awaiting confirmation");
    // Still busy on the last day of work
    expect(status("2026-06-01", "2026-06-15")).toBe("in progress");
  });
});
