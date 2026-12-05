"use client";
import { Flag } from "lucide-react";
import HeartSave from "@/components/heart-save";
import { Button } from "@/components/ui/button";
import { CategoryIcon } from "@/lib/job-categories";
import { areaLabel, formatDateShort, getTimeAgo } from "@/lib/utils";
import JobModeration from "@/modules/admin/ui/job-moderation";
import ReportDialog from "@/modules/report/ui/report-dialog";
import type { JobPageData } from "./types";
import PhotoGallery from "./photo-gallery";

/** What the job is, before any of the detail. */
export default function JobHeading({
  data,
  canReport,
  isAdmin,
}: Readonly<{ data: JobPageData; canReport: boolean; isAdmin: boolean }>) {
  const { job, moderation } = data;
  return (
    <header className='space-y-3 p-4 sm:p-6'>
      {moderation && (
        <p
          role='note'
          className='rounded-md border border-red-300 bg-red-50 p-3 text-sm break-words text-red-900'
        >
          A moderator has hidden this job from the public.
          {moderation.reason && ` Reason: ${moderation.reason}`}
        </p>
      )}
      {isAdmin && <JobModeration jobId={job.id} hidden={!!moderation} />}

      <div className='flex items-center justify-between gap-3'>
        <p className='flex min-w-0 flex-wrap items-center gap-x-3 text-sm text-muted-foreground'>
          <span className='flex items-center gap-1.5'>
            <CategoryIcon category={job.category} className='size-4' />
            {job.category ?? "Other"}
          </span>
          {job.job_type && <span>{job.job_type}</span>}
        </p>
        <div className='flex shrink-0 items-center'>
          <HeartSave jobId={job.id} isSaved={data.isSaved} />
          {canReport && (
            <ReportDialog
              targetType='job'
              targetId={job.id}
              trigger={
                <Button
                  variant='ghost'
                  size='icon'
                  aria-label='Report this job'
                  className='size-8 text-muted-foreground'
                >
                  <Flag />
                </Button>
              }
            />
          )}
        </div>
      </div>

      <h1 className='text-2xl font-semibold tracking-tight break-words sm:text-3xl'>
        {job.title}
      </h1>
      {job.short_description && (
        <p className='break-words text-muted-foreground'>
          {job.short_description}
        </p>
      )}
      <p className='flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground'>
        <span className='break-words text-foreground'>{areaLabel(job)}</span>
        <span>Posted {getTimeAgo(job.createdAt ?? "").toLowerCase()}</span>
        {job.expires_at && (
          <span>Apply by {formatDateShort(job.expires_at)}</span>
        )}
      </p>

      <PhotoGallery photos={data.photos} title={job.title ?? "Job"} />
    </header>
  );
}
