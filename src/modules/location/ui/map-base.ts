/** What every map of the site shares. Browser only. */
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | <a href="https://www.geoapify.com/">Powered by Geoapify</a>';

/** The site's green, for shapes drawn on the map. */
export const MAP_COLOR = "#1f6b45";

export const addTiles = (map: L.Map) =>
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: ATTRIBUTION,
  }).addTo(map);
