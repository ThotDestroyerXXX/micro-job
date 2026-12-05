"use client";
import Link from "next/link";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import PageHeader from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { useTRPC } from "@/trpc/client";
import { CLOSED_LABELS } from "../../utils/application-rules";
import JobRow, { JobRows } from "../components/job-row";

export default function SavedJobsView() {
  const trpc = useTRPC();
  const query = useSuspenseInfiniteQuery(
    trpc.job.getSaved.infiniteQueryOptions({}, offsetPaging)
  );
  const saved = loadedItems(query.data.pages, (item) => item.job.id);

  return (
    <main className='mx-auto min-h-screen max-w-4xl space-y-4 p-4 sm:p-6'>
      <PageHeader
        title='Saved jobs'
        description='Jobs you marked with a heart.'
      />

      {saved.length === 0 ? (
        <Empty className='rounded-md border bg-card'>
          <EmptyDescription>You have not saved any jobs yet.</EmptyDescription>
          <EmptyContent>
            <Button asChild>
              <Link href='/job'>Browse jobs</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <JobRows label='Saved jobs'>
            {saved.map((item) => (
              <JobRow
                key={item.job.id}
                job={item.job}
                employer={item.user}
                isSaved={item.isSaved}
                note={
                  item.closedReason
                    ? CLOSED_LABELS[item.closedReason]
                    : undefined
                }
              />
            ))}
          </JobRows>
          <LoadMore query={query} label='Load more' />
        </>
      )}
    </main>
  );
}
