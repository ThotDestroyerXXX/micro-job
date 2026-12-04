import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  JobListFilters,
  jobSearchHref,
  parseJobFilters,
} from "../config/job-list.config";

/**
 * The page address holds the filters. Next.js passes a changed address on only
 * when the new results are ready, so the choice is also kept here until then:
 * a ticked box has to look ticked at once.
 */
export function useJobFilters() {
  const searchParams = useSearchParams();
  const address = searchParams.toString();
  const [pending, setPending] = useState<{
    from: string;
    filters: JobListFilters;
  } | null>(null);

  // The address has caught up, or changed for another reason
  if (pending && pending.from !== address) setPending(null);

  const filters =
    pending?.from === address ? pending.filters : parseJobFilters(searchParams);

  const change = (changes: Partial<JobListFilters>) => {
    const next = { ...filters, ...changes };
    setPending({ from: address, filters: next });
    // No reload: Next.js picks the new address up by itself
    window.history.replaceState(null, "", jobSearchHref(next));
  };

  return [filters, change] as const;
}
