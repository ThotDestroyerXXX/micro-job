/**
 * Address lookups through Geoapify. The API key never leaves the server.
 * https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/
 */
import type { Coordinates, Place } from "@/lib/geo";

const API = "https://api.geoapify.com/v1/geocode";

export class GeocoderUnavailable extends Error {}

export interface GeoapifyResult {
  formatted?: string;
  lat?: number;
  lon?: number;
  suburb?: string;
  district?: string;
  neighbourhood?: string;
  city?: string;
  town?: string;
  village?: string;
  county?: string;
  state?: string;
  country?: string;
}

/** Neighbourhood and city only: never a street or a house number. */
export function areaOf(result: GeoapifyResult): string {
  const district = result.suburb ?? result.district ?? result.neighbourhood;
  const city = result.city ?? result.town ?? result.village ?? result.county;
  const parts = [district, city].filter(Boolean);
  if (parts.length === 0) parts.push(result.state, result.country);
  return [...new Set(parts.filter(Boolean))].join(", ");
}

/** Accepts both the `format=json` and the GeoJSON response shapes. */
export function parsePlaces(body: unknown): Place[] {
  const data = body as {
    results?: GeoapifyResult[];
    features?: { properties: GeoapifyResult }[];
  };
  const results =
    data.results ?? data.features?.map((feature) => feature.properties) ?? [];

  return results.flatMap((result) => {
    const area = areaOf(result);
    if (!result.formatted || !area) return [];
    if (typeof result.lat !== "number" || typeof result.lon !== "number") {
      return [];
    }
    return [
      {
        label: result.formatted,
        area,
        latitude: result.lat,
        longitude: result.lon,
      },
    ];
  });
}

// ---- Fake used by automated tests, so that they never call the real service

const FAKE_PLACES: Place[] = [
  {
    label: "10 Jalan Kebon Jeruk, Jakarta, Indonesia",
    area: "Kebon Jeruk, Jakarta",
    latitude: -6.1925,
    longitude: 106.7691,
  },
  {
    label: "5 Jalan Dago, Bandung, Indonesia",
    area: "Dago, Bandung",
    latitude: -6.885,
    longitude: 107.6137,
  },
  {
    label: "221 Central Park West, New York, United States",
    area: "Upper West Side, New York",
    latitude: 40.7826,
    longitude: -73.9712,
  },
];

const isFake = () =>
  process.env.GEOCODER === "fake" && process.env.VERCEL_ENV !== "production";

function fakeSearch(text: string) {
  const needle = text.toLowerCase();
  return FAKE_PLACES.filter((p) => p.label.toLowerCase().includes(needle));
}

function fakeReverse({ latitude, longitude }: Coordinates) {
  const distance = (p: Place) =>
    Math.hypot(p.latitude - latitude, p.longitude - longitude);
  const [nearest] = [...FAKE_PLACES].sort((a, b) => distance(a) - distance(b));
  return [{ ...nearest, latitude, longitude }];
}

// ----

async function request(path: string, params: Record<string, string>) {
  const apiKey = process.env.GEOAPIFY_API_KEY;
  if (!apiKey) throw new GeocoderUnavailable("GEOAPIFY_API_KEY is not set");

  const query = new URLSearchParams({ ...params, format: "json", apiKey });
  const response = await fetch(`${API}/${path}?${query}`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) {
    throw new GeocoderUnavailable(`Geoapify answered ${response.status}`);
  }
  return parsePlaces(await response.json());
}

export async function searchPlaces(
  text: string,
  near?: Coordinates
): Promise<Place[]> {
  if (isFake()) return fakeSearch(text);
  return request("autocomplete", {
    text,
    limit: "5",
    ...(near && { bias: `proximity:${near.longitude},${near.latitude}` }),
  });
}

export async function reverseGeocode(position: Coordinates): Promise<Place[]> {
  if (isFake()) return fakeReverse(position);
  return request("reverse", {
    lat: String(position.latitude),
    lon: String(position.longitude),
    limit: "1",
  });
}
