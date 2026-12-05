/** What the results map shows. No browser or database here. */

export interface PinJob {
  id: string;
  title: string;
  pay: string;
  area: string;
  /** Rounded to about a kilometre; null for remote work */
  latitude: number | null;
  longitude: number | null;
}

export interface Pin {
  key: string;
  latitude: number;
  longitude: number;
  label: string;
  jobs: PinJob[];
}

/**
 * One pin per spot. Positions are rounded, so several jobs often share one: such
 * a pin says how many, instead of hiding all but the top one.
 */
export function groupPins(jobs: PinJob[]): Pin[] {
  const spots = new Map<string, PinJob[]>();
  for (const job of jobs) {
    if (job.latitude === null || job.longitude === null) continue;
    const key = `${job.latitude},${job.longitude}`;
    spots.set(key, [...(spots.get(key) ?? []), job]);
  }
  return [...spots].map(([key, here]) => ({
    key,
    latitude: here[0].latitude!,
    longitude: here[0].longitude!,
    label: here.length === 1 ? here[0].pay : `${here.length} jobs`,
    jobs: here,
  }));
}
