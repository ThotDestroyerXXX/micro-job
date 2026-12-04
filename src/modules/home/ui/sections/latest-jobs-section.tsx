"use client";
import { Suspense } from "react";
import Link from "next/link";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import NotFound from "@/components/not-found";
import { JobListSkeleton } from "@/components/page-skeletons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { DistanceUnit } from "@/lib/geo";
import { jobListPaging } from "@/modules/job/config/job-list.config";
import JobCard from "@/modules/job/ui/components/job-card";
import { useTRPC } from "@/trpc/client";
import { homeJobsInput, HomeLocation } from "../../config/home.config";

interface Props {
  near: HomeLocation | null;
  unit: DistanceUnit;
}

/** Jobs close to the place on the visitor's profile, otherwise the newest. */
export default function LatestJobs({ near, unit }: Readonly<Props>) {
  return (
    <section>
      <div className='flex items-center justify-between gap-4 mb-4'>
        <h2 className='text-2xl font-bold text-gray-900'>
          {near ? `Jobs near ${near.area}` : "Latest jobs"}
        </h2>
        <Button asChild variant='link'>
          <Link href='/job'>Browse all jobs</Link>
        </Button>
      </div>
      <ErrorBoundary fallback={<NotFound message='Could not load jobs' />}>
        <Suspense fallback={<JobListSkeleton />}>
          <Jobs near={near} unit={unit} />
        </Suspense>
      </ErrorBoundary>
    </section>
  );
}

function Jobs({ near, unit }: Readonly<Props>) {
  const trpc = useTRPC();
  // The same kind of query as the job list, so saving a job updates both
  const { data } = useSuspenseInfiniteQuery(
    trpc.job.getAll.infiniteQueryOptions(homeJobsInput(near), jobListPaging)
  );
  const jobs = data.pages[0].items;

  if (jobs.length === 0) {
    return (
      <Card className='p-10 text-center border-0 shadow-sm bg-white'>
        <p className='text-gray-600'>No open jobs yet.</p>
      </Card>
    );
  }

  return (
    <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
      {jobs.map((item) => (
        <Link key={item.job.id} href={`/job/${item.job.id}`}>
          <JobCard
            job={item.job}
            userJob={item.user}
            viewMode='grid'
            isSaved={item.isSaved}
            distanceKm={item.distanceKm}
            unit={unit}
          />
        </Link>
      ))}
    </div>
  );
}
