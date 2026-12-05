"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { List, Map as MapIcon } from "lucide-react";
import LoadMore from "@/components/load-more";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { DistanceUnit } from "@/lib/geo";
import { pay } from "@/lib/money";
import { loadedItems } from "@/lib/paging";
import { areaLabel, cn } from "@/lib/utils";
import { useDistanceUnit } from "@/modules/location/hooks/use-distance-unit";
import { useTRPC } from "@/trpc/client";
import {
  DEFAULT_JOB_FILTERS,
  hasPlace,
  jobListPaging,
  toJobListInput,
} from "../../config/job-list.config";
import { useJobFilters } from "../../hooks/use-job-filters";
import { groupPins } from "../../utils/map-pins";
import type { AvailabilityState } from "../components/filter-content";
import JobFilter, { JobFilterSheet } from "../components/job-filter";
import JobRow, { JobRows } from "../components/job-row";
import JobSort from "../components/job-sort";
import ResultsMap from "../components/results-map";
import SearchBar from "../components/search-bar";

/** From here up the map sits beside the list; below, one of them shows. */
const BESIDE = "(min-width: 80rem)";

export default function JobList({
  initialUnit,
  availability,
}: Readonly<{ initialUnit: DistanceUnit; availability: AvailabilityState }>) {
  const router = useRouter();
  const [unit, setUnit] = useDistanceUnit(initialUnit);
  const [filters, change] = useJobFilters();
  const beside = useMediaQuery(BESIDE);
  const [mapChosen, setMapChosen] = useState(false);
  const [pointed, setPointed] = useState<string | null>(null);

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
  const { pages } = query.data;

  // A job posted while browsing can shift one onto two pages
  const jobs = useMemo(
    () => loadedItems(pages, (item) => item.job.id),
    [pages]
  );
  const total = pages[pages.length - 1].total;
  const pins = useMemo(
    () =>
      groupPins(
        jobs.map(({ job }) => ({
          id: job.id,
          title: job.title ?? "Job",
          pay: pay(job.pay_amount, job.pay_type),
          area: areaLabel(job),
          latitude: job.approxLatitude,
          longitude: job.approxLongitude,
        }))
      ),
    [jobs]
  );

  const select = (jobId: string) => {
    setPointed(jobId);
    document
      .querySelector(`[data-job="${CSS.escape(jobId)}"]`)
      ?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className='space-y-4'>
      <SearchBar
        // Starts again when the search is changed from elsewhere
        key={`${filters.q}|${filters.latitude}|${filters.longitude}`}
        filters={filters}
        unit={unit}
        onUnitChange={setUnit}
        onSearch={change}
      />

      <div className='flex flex-wrap items-center justify-between gap-2'>
        <p role='status' className='text-sm text-muted-foreground'>
          {total} job{total === 1 ? "" : "s"}
        </p>
        <div className='flex flex-wrap gap-2'>
          <JobFilterSheet
            filters={filters}
            onChange={change}
            availability={availability}
          />
          <Button
            variant='outline'
            className='xl:hidden'
            onClick={() => setMapChosen(!mapChosen)}
          >
            {mapChosen ? <List /> : <MapIcon />}
            {mapChosen ? "List" : "Map"}
          </Button>
          <JobSort filters={filters} onSort={(sort) => change({ sort })} />
        </div>
      </div>

      <div className='grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_minmax(0,0.8fr)]'>
        <JobFilter
          filters={filters}
          onChange={change}
          availability={availability}
        />

        <div
          className={cn(
            "min-w-0 space-y-4 transition-opacity",
            mapChosen && "max-xl:hidden",
            input !== shownInput && "opacity-60"
          )}
        >
          {jobs.length === 0 ? (
            <Empty className='rounded-md border bg-card'>
              <EmptyHeader>
                <EmptyTitle>No matching jobs</EmptyTitle>
                <EmptyDescription>
                  {hasPlace(filters)
                    ? "Try a wider radius, other words or fewer filters."
                    : "Try other words or fewer filters."}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button
                  variant='outline'
                  onClick={() => change(DEFAULT_JOB_FILTERS)}
                >
                  Start over
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <JobRows label='Jobs'>
              {jobs.map((item) => (
                <JobRow
                  key={item.job.id}
                  job={item.job}
                  employer={item.user}
                  isSaved={item.isSaved}
                  distanceKm={item.distanceKm}
                  unit={unit}
                  highlighted={pointed === item.job.id}
                  onPoint={setPointed}
                />
              ))}
            </JobRows>
          )}
          <LoadMore query={query} label='Load more' />
        </div>

        <div className={cn("min-w-0", !mapChosen && "max-xl:hidden")}>
          <div className='sticky top-24 flex h-[calc(100dvh-16rem)] min-h-80 flex-col gap-2 lg:h-[calc(100dvh-7rem)]'>
            <div className='min-h-0 flex-1'>
              {(beside || mapChosen) && (
                <ResultsMap
                  pins={pins}
                  activeId={pointed}
                  center={
                    hasPlace(filters)
                      ? {
                          latitude: filters.latitude!,
                          longitude: filters.longitude!,
                        }
                      : null
                  }
                  onSelect={select}
                  onOpen={(jobId) => router.push(`/job/${jobId}`)}
                />
              )}
            </div>
            <p className='text-xs text-muted-foreground'>
              Positions are approximate. Remote jobs have no pin.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
