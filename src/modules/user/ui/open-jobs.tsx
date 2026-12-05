"use client";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { DollarSign, MapPin } from "lucide-react";
import LoadMore from "@/components/load-more";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { areaLabel } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import type { PublicProfile } from "../server/profile";

/** A member's open jobs: those that came with the profile, and more. */
export default function OpenJobs({
  userId,
  profile,
}: Readonly<{ userId: string; profile: PublicProfile }>) {
  const trpc = useTRPC();
  const query = useInfiniteQuery(
    trpc.user.openJobs.infiniteQueryOptions(
      { userId },
      {
        ...offsetPaging,
        initialData: {
          pages: [
            { items: profile.openJobs, nextCursor: profile.moreOpenJobs },
          ],
          pageParams: [null],
        },
      }
    )
  );
  const jobs = loadedItems(query.data?.pages ?? [], (job) => job.id);

  return (
    <Card className='py-6'>
      <CardHeader>
        <CardTitle>Open jobs</CardTitle>
      </CardHeader>
      <CardContent className='space-y-3'>
        {jobs.length === 0 ? (
          <p className='text-gray-500'>No open jobs.</p>
        ) : (
          <ul className='divide-y'>
            {jobs.map((job) => (
              <li key={job.id} className='py-3'>
                <Link
                  href={`/job/${job.id}`}
                  className='font-medium break-words text-blue-600'
                >
                  {job.title}
                </Link>
                <p className='flex flex-wrap gap-x-4 text-sm text-gray-600'>
                  <span className='flex items-center gap-1'>
                    <DollarSign className='h-3 w-3' />
                    {job.pay_amount}
                    {job.pay_type === "Hourly" && " / hour"}
                  </span>
                  <span className='flex items-center gap-1 break-all'>
                    <MapPin className='h-3 w-3 shrink-0' />
                    {areaLabel(job)}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        )}
        <LoadMore query={query} label='More Jobs' />
      </CardContent>
    </Card>
  );
}
