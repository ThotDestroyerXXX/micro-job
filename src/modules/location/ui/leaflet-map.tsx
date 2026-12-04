"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Coordinates } from "@/lib/geo";

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | <a href="https://www.geoapify.com/">Powered by Geoapify</a>';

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
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: ATTRIBUTION,
    }).addTo(map);

    // A pin for the real spot; a wide circle when only the area is known
    const style = { color: "#7c3aed", fillOpacity: exact ? 0.9 : 0.15 };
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
      className='relative z-0 h-64 w-full overflow-hidden rounded-lg'
    />
  );
}
