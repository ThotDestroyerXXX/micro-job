"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import type { Coordinates } from "@/lib/geo";
import { addTiles, MAP_COLOR } from "./map-base";

/** Browser only: import through `location-map`. */
export default function LeafletMap({
  latitude,
  longitude,
  exact,
}: Readonly<Coordinates & { exact: boolean }>) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const position: L.LatLngTuple = [latitude, longitude];
    const map = L.map(ref.current, { scrollWheelZoom: false }).setView(
      position,
      exact ? 16 : 13
    );
    addTiles(map);

    // A pin for the real spot; a wide circle when only the area is known
    const style = { color: MAP_COLOR, fillOpacity: exact ? 0.9 : 0.15 };
    if (exact) L.circleMarker(position, { ...style, radius: 9 }).addTo(map);
    else L.circle(position, { ...style, radius: 900 }).addTo(map);

    return () => {
      map.remove();
    };
  }, [latitude, longitude, exact]);

  return (
    <div
      ref={ref}
      role='img'
      aria-label={exact ? "Map of the job address" : "Map of the job area"}
      className='relative z-0 h-64 w-full overflow-hidden rounded-md border'
    />
  );
}
