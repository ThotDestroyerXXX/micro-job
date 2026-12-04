import { afterEach, describe, expect, it, vi } from "vitest";
import {
  defaultUnit,
  formatDistance,
  roundCoordinate,
  toKilometres,
} from "@/lib/geo";
import { areaLabel } from "@/lib/utils";
import {
  areaOf,
  GeocoderUnavailable,
  parsePlaces,
  searchPlaces,
} from "@/modules/location/server/geocoder";

describe("distances", () => {
  it("uses miles only where people do", () => {
    expect(defaultUnit("en-US,en;q=0.9")).toBe("mi");
    expect(defaultUnit("en-GB")).toBe("mi");
    expect(defaultUnit("id-ID,id;q=0.9")).toBe("km");
    expect(defaultUnit("en")).toBe("km");
    expect(defaultUnit(null)).toBe("km");
  });

  it("converts and formats", () => {
    expect(toKilometres(10, "mi")).toBeCloseTo(16.09, 2);
    expect(formatDistance(0.4, "km")).toBe("< 1 km");
    expect(formatDistance(3.24, "km")).toBe("3.2 km");
    expect(formatDistance(16.0934, "mi")).toBe("10 mi");
  });

  it("rounds a position to about a kilometre", () => {
    expect(roundCoordinate(-6.192512)).toBe(-6.19);
    expect(roundCoordinate(106.769149)).toBe(106.77);
  });
});

describe("public location text", () => {
  it("shows the area, never an address", () => {
    expect(areaLabel({ location_type: "remote", area: null })).toBe("Remote");
    expect(areaLabel({ location_type: "on-site", area: "Dago" })).toBe("Dago");
    expect(areaLabel({ location_type: "hybrid", area: "Dago" })).toBe(
      "Hybrid · Dago"
    );
    expect(areaLabel({ location_type: "on-site", area: null })).toBe("On-site");
  });
});

describe("geocoder answers", () => {
  const result = {
    formatted: "10 Secret Street, Dago, Bandung, Indonesia",
    street: "Secret Street",
    housenumber: "10",
    suburb: "Dago",
    city: "Bandung",
    lat: -6.88,
    lon: 107.61,
  };

  it("builds an area without the street or house number", () => {
    expect(areaOf(result)).toBe("Dago, Bandung");
    expect(areaOf({ state: "West Java", country: "Indonesia" })).toBe(
      "West Java, Indonesia"
    );
    expect(areaOf({ suburb: "Bandung", city: "Bandung" })).toBe("Bandung");
  });

  it("reads both response formats and drops incomplete entries", () => {
    const place = {
      label: result.formatted,
      area: "Dago, Bandung",
      latitude: -6.88,
      longitude: 107.61,
    };
    expect(parsePlaces({ results: [result, { city: "Nowhere" }] })).toEqual([
      place,
    ]);
    expect(parsePlaces({ features: [{ properties: result }] })).toEqual([
      place,
    ]);
    expect(parsePlaces({})).toEqual([]);
  });

  describe("the test double", () => {
    afterEach(() => vi.unstubAllEnvs());

    it("is ignored in production", async () => {
      vi.stubEnv("GEOCODER", "fake");
      vi.stubEnv("GEOAPIFY_API_KEY", "");
      await expect(searchPlaces("Jalan")).resolves.toHaveLength(2);

      vi.stubEnv("VERCEL_ENV", "production");
      await expect(searchPlaces("Jalan")).rejects.toThrow(GeocoderUnavailable);
    });
  });
});
