import { useState } from "react";
import { Coordinates, roundCoordinate } from "@/lib/geo";

/**
 * Asks the device where it is. The position is rounded to about a kilometre
 * unless the exact one is requested (an employer placing their own job).
 */
export function useCurrentLocation({ exact = false } = {}) {
  const [isLocating, setIsLocating] = useState(false);

  const locate = () =>
    new Promise<Coordinates>((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("This device cannot share its location"));
        return;
      }
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          setIsLocating(false);
          const round = exact ? (value: number) => value : roundCoordinate;
          resolve({
            latitude: round(coords.latitude),
            longitude: round(coords.longitude),
          });
        },
        () => {
          setIsLocating(false);
          reject(new Error("Location access was not allowed"));
        },
        { timeout: 10_000, maximumAge: 60_000 }
      );
    });

  return { locate, isLocating };
}
