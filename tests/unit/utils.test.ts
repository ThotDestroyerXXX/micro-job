import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addressDisplay,
  formatDate,
  formatDateShort,
  getExperienceLevel,
  getJobDuration,
  getTimeAgo,
} from "@/lib/utils";
import {
  getApplicationStatusColor,
  getJobStatus,
} from "@/modules/job/utils/job-status";
import { JOB_CATEGORY_GRADIENTS } from "@/lib/job-category-gradients";
import { jobCategories } from "@/db/schema";

describe("formatting helpers", () => {
  it("formats calendar dates without shifting the day", () => {
    expect(formatDate("2026-03-05")).toBe("March 5, 2026");
    expect(formatDateShort("2026-03-05")).toBe("Mar 5, 2026");
  });

  it("describes a job duration", () => {
    expect(getJobDuration("2026-03-05", "2026-03-05")).toBe("Same day");
    expect(getJobDuration("2026-03-05", "2026-03-06")).toBe("1 day");
    expect(getJobDuration("2026-03-05", "2026-03-09")).toBe("4 days");
  });

  it("hides the address for remote and hybrid jobs", () => {
    expect(addressDisplay("remote", "Main St")).toBe("Remote");
    expect(addressDisplay("hybrid", "Main St")).toBe("Hybrid");
    expect(addressDisplay("on-site", "Main St")).toBe("Main St");
  });

  it("derives an experience level from skill years", () => {
    expect(getExperienceLevel([])).toBe("Beginner");
    expect(getExperienceLevel([{ name: "a", years: 2 }])).toBe("Intermediate");
    expect(getExperienceLevel([{ name: "a", years: 6 }])).toBe("Expert");
  });

  it("has a gradient for every job category", () => {
    for (const category of jobCategories.enumValues) {
      expect(JOB_CATEGORY_GRADIENTS[category].gradient).toContain("from-");
    }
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
    expect(getJobStatus("2026-07-01", "2026-07-02", 0).status).toBe("active");
    // The deadline day itself still counts
    expect(getJobStatus("2026-06-15", "2026-07-02", 0).status).toBe("active");
    expect(getJobStatus("2026-06-01", "2026-06-02", 1).status).toBe(
      "completed"
    );
    expect(getJobStatus("2026-06-01", "2026-06-02", 0).status).toBe("expired");
  });

  it("derives an application status from the job dates", () => {
    const status = (start: string, end: string) =>
      getApplicationStatusColor("accepted", start, end).status;
    expect(status("2026-07-01", "2026-07-02")).toBe("accepted");
    expect(status("2026-06-01", "2026-07-02")).toBe("in progress");
    // The dates alone never say that work is completed
    expect(status("2026-06-01", "2026-06-02")).toBe("work ended");
    expect(
      getApplicationStatusColor("accepted", "2026-06-01", "2026-06-02", true)
        .status
    ).toBe("awaiting confirmation");
    // Still busy on the last day of work
    expect(status("2026-06-01", "2026-06-15")).toBe("in progress");
  });
});
