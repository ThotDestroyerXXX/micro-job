/** Location helpers shared by the browser and the server. */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Place extends Coordinates {
  /** The full address, shown only to people allowed to see it */
  label: string;
  /** Neighbourhood and city, safe to show to anyone */
  area: string;
}

/**
 * Two decimals is roughly one kilometre. Everything the public learns about a
 * job's position is computed from coordinates rounded like this.
 */
export const roundCoordinate = (value: number) => Math.round(value * 100) / 100;

export type DistanceUnit = "km" | "mi";

export const KM_PER_MILE = 1.609344;
export const RADIUS_OPTIONS = [5, 10, 25, 50, 100] as const;
export const DEFAULT_RADIUS = 25;
export const UNIT_COOKIE = "units";

/** Miles for the few regions that use them, kilometres elsewhere. */
export function defaultUnit(locale?: string | null): DistanceUnit {
  const first = locale?.split(",")[0]?.split(";")[0]?.trim() ?? "";
  const region = first.split("-")[1]?.toUpperCase();
  return region && ["US", "GB", "LR", "MM"].includes(region) ? "mi" : "km";
}

export const toKilometres = (value: number, unit: DistanceUnit) =>
  unit === "mi" ? value * KM_PER_MILE : value;

export function formatDistance(kilometres: number, unit: DistanceUnit) {
  const value = unit === "mi" ? kilometres / KM_PER_MILE : kilometres;
  if (value < 1) return `< 1 ${unit}`;
  // One decimal only while it still reads as a short distance
  return `${value < 9.95 ? value.toFixed(1) : Math.round(value)} ${unit}`;
}
