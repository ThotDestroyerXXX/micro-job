"use client";
import Link from "next/link";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { Badge } from "@/components/ui/badge";
import { offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import Empty from "./empty";
import JobVisibility from "./job-visibility";
import ListControls, { useListControls } from "./list-controls";
import type { AdminActions } from "./use-admin-actions";

export default function JobsTab({
  actions,
}: Readonly<{ actions: AdminActions }>) {
  const trpc = useTRPC();
  const controls = useListControls();
  const query = useInfiniteQuery(
    trpc.admin.jobs.infiniteQueryOptions(controls.input, {
      ...offsetPaging,
      placeholderData: keepPreviousData,
    })
  );
  const jobs = query.data?.pages.flatMap((page) => page.items);

  return (
    <div className='space-y-3'>
      <ListControls
        controls={controls}
        label='Search by title or owner'
        flagged='Hidden'
      />
      {!jobs ? (
        <Empty text={query.error?.message ?? "Loading..."} />
      ) : jobs.length === 0 ? (
        <Empty text='No jobs found.' />
      ) : (
        <ul className='space-y-3'>
          {jobs.map((found) => (
            <li
              key={found.id}
              aria-label={found.title ?? "Job"}
              className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow'
            >
              <div className='min-w-0 text-sm'>
                <p className='flex flex-wrap items-center gap-2'>
                  <Link
                    href={`/job/${found.id}`}
                    className='font-medium break-all text-blue-600'
                  >
                    {found.title}
                  </Link>
                  <Badge
                    variant={
                      found.state === "Hidden" ? "destructive" : "secondary"
                    }
                  >
                    {found.state}
                  </Badge>
                </p>
                <p className='text-gray-600'>
                  by{" "}
                  <Link
                    href={`/users/${found.ownerId}`}
                    className='hover:underline'
                  >
                    {found.owner}
                  </Link>
                  {found.createdAt &&
                    ` · posted ${formatDateShort(found.createdAt)}`}
                </p>
                {found.hiddenAt && (
                  <p className='break-words text-gray-600'>
                    {found.hiddenReason}
                  </p>
                )}
              </div>
              <JobVisibility
                actions={actions}
                jobId={found.id}
                hidden={!!found.hiddenAt}
              />
            </li>
          ))}
        </ul>
      )}
      <LoadMore query={query} />
    </div>
  );
}
