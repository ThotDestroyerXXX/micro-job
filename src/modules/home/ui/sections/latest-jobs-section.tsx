"use client";
import Link from "next/link";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import Loaded from "@/components/loaded";
import { EmptyLine } from "@/components/panel";
import type { DistanceUnit } from "@/lib/geo";
import { jobListPaging } from "@/modules/job/config/job-list.config";
import JobRow, { JobRows } from "@/modules/job/ui/components/job-row";
import { useTRPC } from "@/trpc/client";
import { homeJobsInput, HomeLocation } from "../../config/home.config";

interface Props {
  near: HomeLocation | null;
  unit: DistanceUnit;
}

/** Jobs close to the place on the visitor's profile, otherwise the newest. */
export default function LatestJobs({ near, unit }: Readonly<Props>) {
  return (
    <section className='space-y-3'>
      <div className='flex items-baseline justify-between gap-4'>
        <h2 className='min-w-0 text-lg font-semibold break-words'>
          {near ? `Jobs near ${near.area}` : "Latest jobs"}
        </h2>
        <Link href='/job' className='shrink-0 text-sm text-primary underline'>
          All jobs
        </Link>
      </div>
      <Loaded rows={6}>
        <Jobs near={near} unit={unit} />
      </Loaded>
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
      <div className='rounded-md border bg-card'>
        <EmptyLine>No open jobs yet.</EmptyLine>
      </div>
    );
  }

  return (
    <JobRows label='Jobs'>
      {jobs.map((item) => (
        <JobRow
          key={item.job.id}
          job={item.job}
          employer={item.user}
          isSaved={item.isSaved}
          distanceKm={item.distanceKm}
          unit={unit}
        />
      ))}
    </JobRows>
  );
}
