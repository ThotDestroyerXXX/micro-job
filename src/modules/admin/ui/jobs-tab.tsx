"use client";
import Link from "next/link";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { STACKED } from "@/components/stacked-table";
import StatusBadge, { Tone } from "@/components/status-badge";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { offsetPaging } from "@/lib/paging";
import { cn, formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AdminTable, { Column } from "./admin-table";
import Empty from "./empty";
import JobVisibility from "./job-visibility";
import ListControls, { useListControls } from "./list-controls";
import type { AdminActions } from "./use-admin-actions";

const TONES: Record<string, Tone> = { Hidden: "bad", Listed: "good" };

const COLUMNS: Column[] = [
  { label: "Job" },
  { label: "Posted by" },
  { label: "State", className: "md:w-28" },
  { label: "Posted", className: "md:w-32" },
  { label: "Actions", className: "md:w-36", unnamed: true },
];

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
        <AdminTable label='Jobs' columns={COLUMNS}>
          <TableBody className={STACKED.body}>
            {jobs.map((found) => (
              <TableRow
                key={found.id}
                aria-label={found.title ?? "Job"}
                className={STACKED.row}
              >
                <TableCell
                  className={cn(STACKED.lead, "px-3 whitespace-normal")}
                >
                  <Link
                    href={`/job/${found.id}`}
                    className='font-medium break-words hover:underline'
                  >
                    {found.title}
                  </Link>
                  {found.hiddenAt && (
                    <p className='break-words text-muted-foreground'>
                      {found.hiddenReason}
                    </p>
                  )}
                </TableCell>
                <TableCell
                  data-label='Posted by'
                  className={cn(STACKED.cell, "px-3 whitespace-normal")}
                >
                  <Link
                    href={`/users/${found.ownerId}`}
                    className='min-w-0 break-words hover:underline'
                  >
                    {found.owner}
                  </Link>
                </TableCell>
                <TableCell
                  data-label='State'
                  className={cn(STACKED.cell, "px-3")}
                >
                  <StatusBadge tone={TONES[found.state] ?? "plain"}>
                    {found.state}
                  </StatusBadge>
                </TableCell>
                <TableCell
                  data-label='Posted'
                  className={cn(STACKED.cell, "px-3")}
                >
                  {found.createdAt
                    ? formatDateShort(found.createdAt)
                    : "Unknown"}
                </TableCell>
                <TableCell className='px-3 text-right max-md:p-0 max-md:text-left'>
                  <JobVisibility
                    actions={actions}
                    jobId={found.id}
                    hidden={!!found.hiddenAt}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </AdminTable>
      )}
      <LoadMore query={query} />
    </div>
  );
}
