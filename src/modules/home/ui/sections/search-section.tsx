"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { DistanceUnit } from "@/lib/geo";
import {
  DEFAULT_JOB_FILTERS,
  jobSearchHref,
} from "@/modules/job/config/job-list.config";
import SearchBar from "@/modules/job/ui/components/search-bar";
import { useDistanceUnit } from "@/modules/location/hooks/use-distance-unit";

/** What the site is, in a line, and the way into it. */
export default function SearchSection({
  initialUnit,
}: Readonly<{ initialUnit: DistanceUnit }>) {
  const router = useRouter();
  const [unit, setUnit] = useDistanceUnit(initialUnit);
  const [options, setOptions] = useState(DEFAULT_JOB_FILTERS);

  return (
    <section className='space-y-4 pt-4 sm:pt-8'>
      <h1 className='text-3xl font-semibold tracking-tight sm:text-4xl'>
        Small jobs near you.
      </h1>
      <SearchBar
        filters={options}
        unit={unit}
        onUnitChange={setUnit}
        onOptionChange={(changes) =>
          setOptions((current) => ({ ...current, ...changes }))
        }
        onSearch={(changes) =>
          router.push(jobSearchHref({ ...options, ...changes }))
        }
      />
    </section>
  );
}
