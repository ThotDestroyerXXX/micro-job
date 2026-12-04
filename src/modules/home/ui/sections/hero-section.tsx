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

export default function Hero({
  initialUnit,
}: Readonly<{ initialUnit: DistanceUnit }>) {
  const router = useRouter();
  const [unit, setUnit] = useDistanceUnit(initialUnit);
  const [options, setOptions] = useState(DEFAULT_JOB_FILTERS);

  return (
    <section className='rounded-2xl bg-gradient-to-br from-blue-600 to-purple-700 px-4 py-10 sm:px-10 sm:py-16'>
      <h1 className='text-center text-3xl sm:text-5xl font-bold text-white'>
        Find small jobs near you
      </h1>
      <p className='mx-auto mt-3 mb-8 max-w-xl text-center text-blue-100'>
        Pick up local work that fits your skills, or get help with a task of
        your own.
      </p>
      <div className='mx-auto max-w-3xl'>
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
      </div>
    </section>
  );
}
