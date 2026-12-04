import { describe, expect, it } from "vitest";
import { currentDay, toDateString } from "@/lib/dates";
import { getClosedReason } from "@/modules/job/utils/application-rules";
import { formatDateShort, getRelativeTime, getTimeAgo } from "@/lib/utils";

describe("calendar days", () => {
  it("keeps the day that was picked in the local calendar", () => {
    // Local midnight is the previous day in UTC for timezones ahead of it
    expect(toDateString(new Date(2026, 0, 15))).toBe("2026-01-15");
  });

  it("ends a day only once it is over everywhere", () => {
    expect(currentDay(new Date("2026-06-16T11:59:00Z"))).toBe("2026-06-15");
    expect(currentDay(new Date("2026-06-16T12:00:00Z"))).toBe("2026-06-16");
  });

  it("never prints an invalid date", () => {
    expect(formatDateShort("")).toBe("Not specified");
    expect(getTimeAgo("")).toBe("");
    expect(getRelativeTime("", "")).toBe("N/A");
  });
});

describe("closed jobs", () => {
  const open = {
    is_active: true,
    expires_at: currentDay(),
    workers_needed: 2,
  };

  it("stays open through the deadline day until positions are filled", () => {
    expect(getClosedReason(open, 1)).toBeNull();
    expect(getClosedReason(open, 2)).toBe("filled");
    expect(getClosedReason({ ...open, expires_at: "2000-01-01" }, 0)).toBe(
      "expired"
    );
    expect(getClosedReason({ ...open, is_active: false }, 0)).toBe("inactive");
  });
});
