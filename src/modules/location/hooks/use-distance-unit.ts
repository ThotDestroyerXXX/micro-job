import { useState } from "react";
import { DistanceUnit, UNIT_COOKIE } from "@/lib/geo";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** The visitor's unit. A cookie lets the server render the same choice. */
export function useDistanceUnit(initial: DistanceUnit) {
  const [unit, setUnit] = useState(initial);

  const changeUnit = (next: DistanceUnit) => {
    document.cookie = `${UNIT_COOKIE}=${next}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
    setUnit(next);
  };

  return [unit, changeUnit] as const;
}
