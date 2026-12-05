/** How an application reads on screen. No database here. */
import type { Tone } from "@/components/status-badge";
import { getApplicationStatusColor } from "@/modules/job/utils/job-status";

const TONES: Record<string, Tone> = {
  accepted: "good",
  "in progress": "good",
  "work ended": "waiting",
  "awaiting confirmation": "waiting",
  rejected: "bad",
  cancelled: "bad",
};

/** The words and colour for where an application stands. */
export function applicationState(
  status: string | null,
  start: string | null,
  end: string | null,
  awaitingConfirmation = false
) {
  const { status: label } = getApplicationStatusColor(
    status ?? "",
    start ?? "",
    end ?? "",
    awaitingConfirmation
  );
  return {
    label: label.charAt(0).toUpperCase() + label.slice(1),
    tone: TONES[label] ?? ("plain" as Tone),
  };
}
