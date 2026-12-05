/** The dashboard's sentences and sums. No database here. */
import { DistanceUnit, formatDistance } from "@/lib/geo";

export const money = (amount: number | string | null) =>
  `$${Number(amount ?? 0).toFixed(2)}`;

/** What a job pays, as a row shows it. */
export const pay = (amount: number | string | null, type: string | null) =>
  type === "Hourly" ? `${money(amount)}/hr` : money(amount);

/** A calendar day written "yyyy-MM-dd", with its weekday: "Tue, Dec 8". */
export const weekdayDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const count = (total: number, word: string) =>
  `${total} ${word}${total === 1 ? "" : "s"}`;

/** Why a job is suggested, such as "2 of 3 skills · 4 km away". */
export function recommendationReason(
  job: {
    matchedSkills: number;
    requiredSkills: number;
    distanceKm: number | null;
    remote: boolean;
    fits: boolean;
  },
  unit: DistanceUnit
) {
  const reasons = [
    job.matchedSkills > 0 &&
      `${job.matchedSkills} of ${count(job.requiredSkills, "skill")}`,
    job.remote
      ? "remote"
      : job.distanceKm !== null &&
        `${formatDistance(job.distanceKm, unit)} away`,
    job.fits && "fits your free days",
  ].filter((reason): reason is string => !!reason);
  const text = reasons.join(" · ") || "recently posted";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The line under the greeting. */
export function factsLine(
  waiting: number,
  next: { date: string; time: string | null } | null
) {
  const needs =
    waiting === 0
      ? "Nothing needs you"
      : `${count(waiting, "thing")} ${waiting === 1 ? "needs" : "need"} you`;
  const work = next
    ? `next work ${weekdayDate(next.date)}${next.time ? ` at ${next.time}` : ""}`
    : "no work scheduled";
  return `${needs} · ${work}`;
}

/** This month's earnings (UTC, as on the earnings page) and what is unpaid. */
export function earningsSummary(
  months: { month: string; total: number; received: number }[],
  now = new Date()
) {
  const current = now.toISOString().slice(0, 7);
  const unpaid = months.reduce(
    (sum, month) => sum + month.total - month.received,
    0
  );
  return {
    thisMonth: months.find((month) => month.month === current)?.total ?? 0,
    unpaid: Math.round(unpaid * 100) / 100,
  };
}
