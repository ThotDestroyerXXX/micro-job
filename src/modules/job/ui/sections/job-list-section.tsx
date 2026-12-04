"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { useDebounce } from "use-debounce";
import JobSort from "../components/job-sort";
import ViewModeToggle from "../components/view-mode-toogle";
import { useTRPC } from "@/trpc/client";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Search, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import JobCard from "../components/job-card";
import JobFilter from "../components/job-filter";
import Link from "next/link";
import {
  DEFAULT_JOB_FILTERS,
  JobListFilters,
  JobSort as SortOption,
  jobListPaging,
  toJobListInput,
} from "../../config/job-list.config";

export default function JobList() {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [filters, setFilters] = useState(DEFAULT_JOB_FILTERS);
  const change =
    <K extends keyof JobListFilters>(key: K) =>
    (value: JobListFilters[K]) =>
      setFilters((current) => ({ ...current, [key]: value }));

  // Wait for the slider to settle before asking the server
  const [payRange] = useDebounce(filters.payRange, 300);
  const input = useMemo(
    () => toJobListInput({ ...filters, payRange }),
    [filters, payRange]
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
      <div className='flex items-center justify-between gap-4 mb-8'>
        <JobSort
          setSortBy={(value) => change("sort")(value as SortOption)}
          sortBy={filters.sort}
        />
        <ViewModeToggle viewMode={viewMode} setViewMode={setViewMode} />
      </div>
      <div className='flex gap-8'>
        <JobFilter
          selectedCategory={filters.category}
          setSelectedCategory={change("category")}
          selectedJobType={filters.jobType}
          setSelectedJobType={change("jobType")}
          selectedLocation={filters.locationType}
          setSelectedLocation={change("locationType")}
          payRange={filters.payRange}
          setPayRange={change("payRange")}
        />
        <div
          className={`flex-1 transition-opacity ${input === shownInput ? "" : "opacity-60"}`}
        >
          {jobs.length === 0 ? (
            <Card className='p-16 text-center shadow-lg border-0 bg-white'>
              <div className='text-gray-400'>
                <Search className='h-16 w-16 mx-auto mb-6 opacity-50' />
                <h3 className='text-2xl font-bold text-gray-600 mb-4'>
                  No Perfect Matches Yet
                </h3>
                <p className='text-lg mb-6'>
                  Try adjusting your filters or search terms to discover more
                  opportunities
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
