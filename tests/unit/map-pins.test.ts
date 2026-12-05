import { describe, expect, it } from "vitest";
import { money, pay } from "@/lib/money";
import { groupPins, PinJob } from "@/modules/job/utils/map-pins";

const job = (id: string, at: [number, number] | null): PinJob => ({
  id,
  title: id,
  pay: pay(20, "Fixed Price"),
  area: "Here",
  latitude: at?.[0] ?? null,
  longitude: at?.[1] ?? null,
});

describe("the pins of a results map", () => {
  it("gathers jobs that share a rounded spot, and skips remote ones", () => {
    const pins = groupPins([
      job("a", [-6.19, 106.77]),
      job("remote", null),
      job("b", [-6.19, 106.77]),
      job("c", [-6.2, 106.8]),
    ]);
    expect(pins.map((pin) => [pin.label, pin.jobs.map((j) => j.id)])).toEqual([
      ["2 jobs", ["a", "b"]],
      ["$20.00", ["c"]],
    ]);
  });
});

describe("money", () => {
  it("reads the same everywhere", () => {
    expect(money("40.00")).toBe("$40.00");
    expect(money(null)).toBe("$0.00");
    expect(pay("12.5", "Hourly")).toBe("$12.50/hr");
    expect(pay(300, "Fixed Price")).toBe("$300.00");
  });
});
