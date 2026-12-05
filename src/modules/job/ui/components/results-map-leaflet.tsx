"use client";
import { useEffect, useRef } from "react";
import L from "leaflet";
import type { Coordinates } from "@/lib/geo";
import { addTiles } from "@/modules/location/ui/map-base";
import type { Pin } from "../../utils/map-pins";

export interface ResultsMapProps {
  pins: Pin[];
  /** The job the visitor is pointing at in the list */
  activeId: string | null;
  /** Where the search looks from, shown when there is nothing to pin */
  center: Coordinates | null;
  onSelect: (jobId: string) => void;
  onOpen: (jobId: string) => void;
}

const PIN_STYLE =
  "absolute font-sans -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md border border-neutral-400 bg-white px-1.5 py-0.5 text-xs font-semibold text-foreground shadow-sm data-[active=true]:border-primary data-[active=true]:bg-primary data-[active=true]:text-primary-foreground";

// Job titles are written by members, so everything on the map is built from
// elements and text, never from a string of HTML
function element<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className: string,
  text = ""
) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function popup(pin: Pin, onOpen: (jobId: string) => void) {
  const box = element(
    "div",
    "max-h-48 min-w-40 space-y-2 overflow-y-auto font-sans"
  );
  for (const job of pin.jobs) {
    const entry = element("div", "text-sm");
    const link = element("a", "block font-medium !text-primary", job.title);
    link.href = `/job/${encodeURIComponent(job.id)}`;
    link.addEventListener("click", (event) => {
      // A new tab or window is left to the browser
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      onOpen(job.id);
    });
    entry.append(
      link,
      element("span", "text-muted-foreground", `${job.pay} · ${job.area}`)
    );
    box.append(entry);
  }
  return box;
}

/** Browser only: import through `results-map`. */
export default function ResultsMapLeaflet({
  pins,
  activeId,
  center,
  onSelect,
  onOpen,
}: Readonly<ResultsMapProps>) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.Marker>());
  const labels = useRef(new Map<string, HTMLElement>());
  // Markers outlive renders, so they call whatever is current
  const handlers = useRef({ onSelect, onOpen });
  useEffect(() => {
    handlers.current = { onSelect, onOpen };
  });

  useEffect(() => {
    if (!container.current) return;
    const created = L.map(container.current, { scrollWheelZoom: false }).setView(
      [0, 0],
      1
    );
    addTiles(created);
    map.current = created;
    const observer = new ResizeObserver(() => created.invalidateSize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      created.remove();
      map.current = null;
    };
  }, []);

  const latitude = center?.latitude;
  const longitude = center?.longitude;

  useEffect(() => {
    const current = map.current;
    if (!current) return;
    const layer = L.layerGroup().addTo(current);
    const placed = markers.current;
    const shown = labels.current;
    for (const pin of pins) {
      const label = element("span", PIN_STYLE, pin.label);
      const names = pin.jobs.map((job) => job.title).join(", ");
      const marker = L.marker([pin.latitude, pin.longitude], {
        icon: L.divIcon({ html: label, className: "", iconSize: [0, 0] }),
        title: names,
        alt: names,
      })
        .bindPopup(popup(pin, (jobId) => handlers.current.onOpen(jobId)))
        .on("click", () => handlers.current.onSelect(pin.jobs[0].id))
        .addTo(layer);
      placed.set(pin.key, marker);
      shown.set(pin.key, label);
    }

    if (pins.length > 0) {
      current.fitBounds(
        L.latLngBounds(pins.map((pin) => [pin.latitude, pin.longitude])),
        { padding: [40, 40], maxZoom: 14, animate: false }
      );
    } else if (latitude !== undefined && longitude !== undefined) {
      current.setView([latitude, longitude], 12, { animate: false });
    }

    return () => {
      layer.remove();
      placed.clear();
      shown.clear();
    };
  }, [pins, latitude, longitude]);

  useEffect(() => {
    for (const pin of pins) {
      const active = pin.jobs.some((job) => job.id === activeId);
      const label = labels.current.get(pin.key);
      if (label) label.dataset.active = String(active);
      markers.current.get(pin.key)?.setZIndexOffset(active ? 1000 : 0);
    }
  }, [activeId, pins]);

  return (
    <div
      ref={container}
      role='region'
      aria-label='Map of the results'
      className='relative z-0 size-full overflow-hidden rounded-md border'
    />
  );
}
