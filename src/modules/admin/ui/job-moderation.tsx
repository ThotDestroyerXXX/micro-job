"use client";
import JobVisibility from "./job-visibility";
import { useAdminActions } from "./use-admin-actions";

/** What a moderator can do from a job's own page. */
export default function JobModeration({
  jobId,
  hidden,
}: Readonly<{ jobId: string; hidden: boolean }>) {
  const actions = useAdminActions();
  return (
    <div className='mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-gray-50 p-3 text-sm'>
      <span className='font-medium text-gray-700'>Moderator tools</span>
      <JobVisibility actions={actions} jobId={jobId} hidden={hidden} />
    </div>
  );
}
