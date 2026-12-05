"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { EmptyLine, Panel } from "@/components/panel";
import { loadedItems, offsetPaging } from "@/lib/paging";
import JobRow, { JobRows } from "@/modules/job/ui/components/job-row";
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
  const jobs = loadedItems(query.data?.pages ?? [], (item) => item.job.id);

  return (
    <Panel title='Open jobs'>
      {jobs.length === 0 ? (
        <EmptyLine>No open jobs.</EmptyLine>
      ) : (
        <>
          <JobRows label='Open jobs' className='rounded-none border-0'>
            {jobs.map(({ job, isSaved }) => (
              <JobRow
                key={job.id}
                job={job}
                employer={profile.person}
                isSaved={isSaved}
              />
            ))}
          </JobRows>
          <div className='border-t p-3 empty:hidden'>
            <LoadMore query={query} label='More jobs' />
          </div>
        </>
      )}
    </Panel>
  );
}
