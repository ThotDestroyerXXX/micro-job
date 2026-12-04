import { jobListSchema } from "@/modules/job/config/job-list.config";
import { roundCoordinate } from "@/lib/geo";

export interface HomeLocation {
  area: string;
  latitude: number;
  longitude: number;
}

/** The place saved on a profile, if there is one. */
export function homeLocation(profile?: {
  location?: string | null;
  latitude?: number | string | null;
  longitude?: number | string | null;
}): HomeLocation | null {
  if (profile?.latitude == null || profile.longitude == null) return null;
  return {
    area: profile.location || "you",
    latitude: roundCoordinate(Number(profile.latitude)),
    longitude: roundCoordinate(Number(profile.longitude)),
  };
}

/** Shared by the server prefetch and the browser query. */
export function homeJobsInput(near: HomeLocation | null) {
  const input = near
    ? {
        sort: "nearest" as const,
        latitude: near.latitude,
        longitude: near.longitude,
      }
    : { sort: "newest" as const };
  return jobListSchema
    .pick({
      sort: true,
      latitude: true,
      longitude: true,
      limit: true,
    })
    .parse({ ...input, limit: 6 });
}
