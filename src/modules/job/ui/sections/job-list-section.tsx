"use client";
import { useDeferredValue, useMemo, useState } from "react";
import JobSort from "../components/job-sort";
import ViewModeToggle from "../components/view-mode-toogle";
import { useTRPC } from "@/trpc/client";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Search, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import JobCard from "../components/job-card";
import JobFilter, { JobFilterSheet } from "../components/job-filter";
import type { AvailabilityState } from "../components/filter-content";
import SearchBar from "../components/search-bar";
import Link from "next/link";
import type { DistanceUnit } from "@/lib/geo";
import { useDistanceUnit } from "@/modules/location/hooks/use-distance-unit";
import {
  hasPlace,
  jobListPaging,
  toJobListInput,
} from "../../config/job-list.config";
import { useJobFilters } from "../../hooks/use-job-filters";

export default function JobList({
  initialUnit,
  availability,
}: Readonly<{ initialUnit: DistanceUnit; availability: AvailabilityState }>) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [unit, setUnit] = useDistanceUnit(initialUnit);
  const [filters, change] = useJobFilters();

  // Compared by content, so that equal filters never look like a new search
  const key = JSON.stringify(toJobListInput(filters, unit));
  const input = useMemo(
    () => JSON.parse(key) as ReturnType<typeof toJobListInput>,
    [key]
  );
  // The previous results stay on screen while new ones load
  const shownInput = useDeferredValue(input);
  const trpc = useTRPC();
  const query = useSuspenseInfiniteQuery(
    trpc.job.getAll.infiniteQueryOptions(shownInput, jobListPaging)
  );
  const { data } = query;

  // A job posted while browsing can shift one onto two pages
  const jobs = [
    ...new Map(
      data.pages
        .flatMap((page) => page.items)
        .map((item) => [item.job.id, item])
    ).values(),
  ];
  const total = data.pages[data.pages.length - 1].total;

  return (
    <>
      <div className='mb-8'>
        <SearchBar
          // Starts again when the search is changed from elsewhere
          key={`${filters.q}|${filters.latitude}|${filters.longitude}`}
          filters={filters}
          unit={unit}
          onUnitChange={setUnit}
          onSearch={change}
        />
      </div>
      <div className='flex items-center justify-between gap-4 mb-8'>
        <div className='flex gap-2'>
          <JobSort filters={filters} onSort={(sort) => change({ sort })} />
          <JobFilterSheet
            filters={filters}
            onChange={change}
            availability={availability}
          />
        </div>
        <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
      </div>
      <div className='flex gap-8'>
        <JobFilter
          filters={filters}
          onChange={change}
          availability={availability}
        />
        <div
          className={`flex-1 min-w-0 transition-opacity ${input === shownInput ? "" : "opacity-60"}`}
        >
          {jobs.length === 0 ? (
            <Card className='p-16 text-center shadow-lg border-0 bg-white'>
              <div className='text-gray-400'>
                <Search className='h-16 w-16 mx-auto mb-6 opacity-50' />
                <h3 className='text-2xl font-bold text-gray-600 mb-4'>
                  No Matching Jobs
                </h3>
                <p className='text-lg mb-6'>
                  {hasPlace(filters)
                    ? "Try a wider radius, other words or fewer filters"
                    : "Try other words or fewer filters"}
                </p>
              </div>
            </Card>
          ) : (
            <div
              className={`space-y-6 ${viewMode === "grid" ? "grid grid-cols-1 xl:grid-cols-2 gap-8" : "flex flex-col w-full"}`}
            >
              {jobs.map((job) => (
                <Link key={job.job.id} href={`/job/${job.job.id}`}>
                  <JobCard
                    job={job.job}
                    userJob={job.user}
                    viewMode={viewMode}
                    isSaved={job.isSaved}
                    distanceKm={job.distanceKm}
                    unit={unit}
                  />
                </Link>
              ))}
            </div>
          )}

          {jobs.length > 0 && (
            <div className='mt-12 text-center'>
              {query.hasNextPage && (
                <Button
                  size='lg'
                  variant='outline'
                  className='bg-white shadow-lg hover:shadow-xl transition-shadow'
                  onClick={() => query.fetchNextPage()}
                  disabled={query.isFetchingNextPage}
                >
                  {query.isFetchingNextPage
                    ? "Loading..."
                    : "Load More Opportunities"}
                  <ChevronDown className='h-4 w-4 ml-2' />
                </Button>
              )}
              <p className='text-sm text-gray-500 mt-3'>
                Showing {jobs.length} of {total} available jobs
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
