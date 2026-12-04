"use client";

import NotFound from "@/components/not-found";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Zap, DollarSign, MapPin, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useTRPC } from "@/trpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { areaLabel, formatDateShort } from "@/lib/utils";
import Link from "next/link";
import { DistanceUnit, formatDistance } from "@/lib/geo";

/** What to say about a job that shares no skill with the user. */
function nearness(
  distanceKm: number | null,
  locationType: string | null,
  unit: DistanceUnit
) {
  if (distanceKm !== null) return formatDistance(distanceKm, unit);
  return locationType === "remote" ? "Remote" : "New";
}

function RecommendedJobSkeleton() {
  return (
    <div className='space-y-3'>
      {Array.from({ length: 3 }).map((test, index) => (
        <Skeleton
          key={`${test}-${index}`}
          className='w-full h-20 bg-gray-200 rounded-lg animate-pulse'
        />
      ))}
    </div>
  );
}

export default function RecommendedJob({
  unit,
}: Readonly<{ unit: DistanceUnit }>) {
  return (
    <section>
      <div className='flex items-center justify-between mb-4'>
        <h2 className='text-xl font-semibold text-gray-900'>
          Recommended for You
        </h2>
        <Button
          asChild
          variant='ghost'
          size='sm'
          className='text-blue-600 hover:text-blue-700'
        >
          <Link href='/job'>View All</Link>
        </Button>
      </div>
      <Suspense fallback={<RecommendedJobSkeleton />}>
        <ErrorBoundary fallback={<NotFound message='Internal Server Error' />}>
          <RecommendedJobSuspense unit={unit} />
        </ErrorBoundary>
      </Suspense>
    </section>
  );
}

function RecommendedJobSuspense({ unit }: Readonly<{ unit: DistanceUnit }>) {
  const trpc = useTRPC();
  const {
    data: { recommended },
  } = useSuspenseQuery(trpc.dashboard.getDashboardData.queryOptions());

  if (recommended.paused) {
    return (
      <p className='rounded-xl bg-white p-4 text-center text-gray-600'>
        You switched off &ldquo;Accepting New Jobs&rdquo;, so nothing is
        suggested.{" "}
        <Link href='/profile' className='text-blue-600'>
          Change it on your profile
        </Link>
        .
      </p>
    );
  }

  return (
    <div className='space-y-3'>
      {recommended.jobs.length > 0 ? (
        recommended.jobs.map((job) => (
          <Card
            key={job.job.id}
            className='hover:shadow-md transition-shadow border-0 bg-white px-2 py-6 '
          >
            <CardContent>
              <div className='flex items-start justify-between mb-3 gap-4'>
                <div className='flex-1'>
                  <h3 className='font-medium text-gray-900 break-all'>
                    {job.job.title}
                  </h3>
                  <p className='text-sm text-gray-600'>{job.employer}</p>
                </div>
                <div className='flex items-center gap-1 bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-medium'>
                  <Zap className='h-3 w-3' />
                  {job.matchPercent !== null
                    ? `${job.matchPercent}% match`
                    : nearness(job.distanceKm, job.job.location_type, unit)}
                </div>
              </div>
              <div className='flex items-center gap-4 mb-3 text-sm'>
                <span className='flex items-center gap-1 text-green-600 font-medium'>
                  <DollarSign className='h-4 w-4' />
                  {job.job.pay_amount}
                </span>
                <span className='flex items-center gap-1 text-gray-500 min-w-0'>
                  <MapPin className='h-4 w-4 shrink-0' />
                  <span className='truncate'>
                    {areaLabel(job.job)}
                    {job.matchPercent !== null &&
                      job.distanceKm !== null &&
                      ` · ${formatDistance(job.distanceKm, unit)}`}
                  </span>
                </span>
                <span className='flex items-center gap-1 text-gray-500 shrink-0'>
                  <Clock className='h-4 w-4' />
                  {formatDateShort(job.job.updatedAt ?? "N/A")}
                </span>
              </div>
              <div className='flex items-center justify-between'>
                <div className='flex gap-1 overflow-hidden'>
                  {job.job.required_skills?.map((skill) => (
                    <Badge key={skill} variant='outline' className='text-xs'>
                      {skill}
                    </Badge>
                  ))}
                </div>
                <Button asChild size='default' className='ml-4'>
                  <Link href={`/job/${job.job.id}`}>Apply</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))
      ) : (
        <div className='p-4 text-center text-gray-500'>
          No recommended jobs found.
        </div>
      )}
    </div>
  );
}
