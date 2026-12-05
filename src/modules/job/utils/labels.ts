/** How stored values read on screen. */
import type { LOCATION_TYPES } from "@/db/enums";

export const WORKPLACE_LABELS: Record<
  (typeof LOCATION_TYPES)[number],
  string
> = {
  remote: "Remote",
  "on-site": "On-site",
  hybrid: "Hybrid",
};
