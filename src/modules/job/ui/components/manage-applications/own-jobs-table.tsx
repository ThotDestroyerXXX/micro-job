"use client";
import Link from "next/link";
import type { inferRouterOutputs } from "@trpc/server";
import { STACKED } from "@/components/stacked-table";
import StatusBadge from "@/components/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CategoryIcon } from "@/lib/job-categories";
import { pay } from "@/lib/money";
import { cn, formatDateShort } from "@/lib/utils";
import type { AppRouter } from "@/trpc/routers/_app";
import { isWithinDays } from "../../../utils/job-status";
import { JOB_STATUS_LABELS } from "../../../utils/labels";
import { statusOf } from "../../../utils/own-jobs";
import JobActionsDropdown from "./job-actions-dropdown";

type Job = inferRouterOutputs<AppRouter>["job"]["getOwnJobs"]["jobs"][number];

/** How close a deadline must be before the list points it out. */
const SOON_DAYS = 7;

function Row({ job }: Readonly<{ job: Job }>) {
  const status = statusOf(job);
  const closing =
    status === "active" &&
    !!job.expires_at &&
    isWithinDays(job.expires_at, SOON_DAYS);
  const waiting = status !== "completed" && job.pendingCount > 0;
  const start = job.start_date ? formatDateShort(job.start_date) : null;
  const end =
    job.end_date && job.end_date !== job.start_date
      ? formatDateShort(job.end_date)
      : null;

  return (
    <TableRow data-job={job.id} className={STACKED.row}>
      <TableCell className={cn(STACKED.lead, "md:px-4")}>
        <Link
          href={`/job/manage-applications/${job.id}`}
          className='font-medium break-words hover:underline'
        >
          {job.title}
        </Link>
        <p className='flex items-center gap-1.5 text-muted-foreground'>
          <CategoryIcon category={job.category} className='size-3.5' />
          {job.category ?? "Other"}
        </p>
      </TableCell>
      <TableCell data-label='Status' className={STACKED.cell}>
        <div className='max-md:text-right'>
          <StatusBadge tone={status === "active" ? "good" : "plain"}>
            {JOB_STATUS_LABELS[status]}
          </StatusBadge>
          {closing && (
            <p className='mt-1 text-xs text-amber-800'>
              Closes {formatDateShort(job.expires_at!)}
            </p>
          )}
        </div>
      </TableCell>
      <TableCell data-label='Waiting' className={STACKED.cell}>
        {waiting ? (
          <StatusBadge tone='waiting'>{job.pendingCount} to answer</StatusBadge>
        ) : (
          <span className='text-muted-foreground'>None</span>
        )}
      </TableCell>
      <TableCell data-label='Filled' className={STACKED.cell}>
        {job.acceptedCount} of {job.workers_needed ?? 1}
      </TableCell>
      <TableCell data-label='Pay' className={cn(STACKED.cell, "tabular-nums")}>
        {pay(job.pay_amount, job.pay_type)}
      </TableCell>
      <TableCell data-label='Work dates' className={STACKED.cell}>
        {start ? (end ? `${start} – ${end}` : start) : "Not set"}
      </TableCell>
      <TableCell className='text-right max-md:p-0 md:px-4'>
        <JobActionsDropdown
          jobId={job.id}
          title={job.title}
          isActive={job.is_active !== false}
          hasWorkers={job.historyCount > 0}
          pendingCount={job.pendingCount}
        />
      </TableCell>
    </TableRow>
  );
}

export default function OwnJobsTable({ jobs }: Readonly<{ jobs: Job[] }>) {
  return (
    <div className='rounded-md border bg-card'>
      <Table className={STACKED.table}>
        <TableHeader className={STACKED.header}>
          <TableRow>
            <TableHead className='px-4'>Job</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Waiting</TableHead>
            <TableHead>Filled</TableHead>
            <TableHead>Pay</TableHead>
            <TableHead>Work dates</TableHead>
            <TableHead className='px-4'>
              <span className='sr-only'>Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={STACKED.body}>
          {jobs.map((job) => (
            <Row key={job.id} job={job} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
