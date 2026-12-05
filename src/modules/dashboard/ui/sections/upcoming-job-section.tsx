"use client";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Calendar, Briefcase } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import NotFound from "@/components/not-found";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useTRPC } from "@/trpc/client";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import Link from "next/link";
import { getApplicationStatusColor } from "@/modules/job/utils/job-status";

// How accepted work stands, in the words of this list
const STATE_LABELS: Record<string, string> = {
  accepted: "Starts later",
  "in progress": "In progress",
  "awaiting confirmation": "Awaiting confirmation",
  "work ended": "Needs to be marked done",
};

function WorkState({
  start,
  end,
  requested,
}: Readonly<{ start: string | null; end: string | null; requested: boolean }>) {
  const state = getApplicationStatusColor(
    "accepted",
    start ?? "",
    end ?? "",
    requested
  );
  return (
    <Badge className={`${state.color} rounded-full border-0`}>
      {STATE_LABELS[state.status]}
    </Badge>
  );
}

function UpcomingJobSkeleton() {
  return (
    <div className='space-y-3'>
      {Array.from({ length: 3 }).map((tes, index) => (
        <div
          key={`${tes}-${index}`}
          className='w-full h-20 bg-gray-200 rounded-lg animate-pulse'
        />
      ))}
    </div>
  );
}

export default function UpcomingJob() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <Calendar className='h-5 w-5 text-blue-600' />
          Upcoming Jobs
        </CardTitle>
        <CardDescription>Work you were accepted for</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense fallback={<UpcomingJobSkeleton />}>
          <ErrorBoundary
            fallback={<NotFound message='Internal Server Error' />}
          >
            <UpcomingJobSuspense />
          </ErrorBoundary>
        </Suspense>
      </CardContent>
    </Card>
  );
}

function UpcomingJobSuspense() {
  const trpc = useTRPC();
  const query = useSuspenseInfiniteQuery(
    trpc.dashboard.upcoming.infiniteQueryOptions({}, offsetPaging)
  );
  const upcomingJobs = loadedItems(
    query.data.pages,
    (item) => item.job_application.id
  );

  return (
    <>
      {upcomingJobs.length > 0 ? (
        <div className='space-y-3'>
          {upcomingJobs.map((job) => (
            <Link
              href='/applications'
              key={job.job_application.id}
              className='flex items-center justify-between gap-2 p-4 bg-gray-50 rounded-lg sm:flex-row flex-col hover:bg-gray-100'
            >
              <div className='flex items-center space-x-4 min-w-0 max-w-full'>
                <div className='w-10 h-10 shrink-0 bg-blue-100 rounded-full flex items-center justify-center'>
                  <Briefcase className='h-5 w-5 text-blue-600' />
                </div>
                <div className='min-w-0 break-words'>
                  <h4 className='font-medium text-gray-900'>{job.job.title}</h4>
                  <p className='text-sm text-gray-600'>with {job.employer}</p>
                </div>
              </div>
              <div className='text-right sm:flex-col flex-row flex items-center gap-2 sm:gap-0'>
                <p className='font-medium text-gray-900'>
                  {formatDateShort(job.job.start_date ?? "")}
                  {", "}
                  {job.job.schedule?.[0]?.startTime?.toString() ?? "TBA"}
                </p>
                <p className='text-sm text-green-600'>$ {job.job.pay_amount}</p>
              </div>
              <WorkState
                start={job.job.start_date}
                end={job.job.end_date}
                requested={!!job.job_application.completion_requested_at}
              />
            </Link>
          ))}
        </div>
      ) : (
        <div className='p-4 text-center text-gray-500'>
          No upcoming jobs found.
        </div>
      )}
      <div className='mt-3'>
        <LoadMore query={query} label='Show More' />
      </div>
    </>
  );
}
