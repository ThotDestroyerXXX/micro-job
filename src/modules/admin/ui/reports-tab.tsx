"use client";
import { useState } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { Stars } from "@/components/rating";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { REPORT_STATUSES, ReportStatus } from "@/db/enums";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { cn, formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AccountActions from "./account-actions";
import Empty from "./empty";
import JobVisibility from "./job-visibility";
import NoteAction from "./note-action";
import type { AdminActions } from "./use-admin-actions";

export default function ReportsTab({
  actions,
}: Readonly<{ actions: AdminActions }>) {
  const trpc = useTRPC();
  const [status, setStatus] = useState<ReportStatus>("open");
  const query = useInfiniteQuery(
    trpc.admin.reports.infiniteQueryOptions({ status }, offsetPaging)
  );
  const reports =
    query.data && loadedItems(query.data.pages, (item) => item.id);

  return (
    <div className='space-y-4'>
      <label className='flex items-center gap-2 text-sm'>
        Show
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as ReportStatus)}
          className='h-9 rounded-md border bg-white px-2 capitalize'
        >
          {REPORT_STATUSES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        reports
      </label>

      {!reports ? (
        <Empty text={query.error?.message ?? "Loading..."} />
      ) : reports.length === 0 ? (
        <Empty text={`No ${status} reports.`} />
      ) : (
        reports.map((item) => (
          <Card
            key={item.id}
            role='article'
            aria-label={`${item.targetType} report`}
            className='border-0 bg-white py-5 shadow'
          >
            <CardContent className='space-y-3 text-sm'>
              <div className='flex flex-wrap items-center gap-2'>
                <Badge className='capitalize'>{item.targetType}</Badge>
                <span className='font-semibold'>{item.reason}</span>
                <span className='text-gray-500'>
                  {formatDateShort(item.createdAt)} · from {item.reporter}
                </span>
              </div>
              <p className='break-words'>{item.details}</p>
              <p>
                About{" "}
                <Link
                  href={`/users/${item.reported.id}`}
                  className='font-medium text-blue-600'
                >
                  {item.reported.name}
                </Link>
                {item.reported.banned && " (suspended)"}
                {item.reported.deleted && " (account deleted)"}
              </p>
              {item.job && (
                <div className='rounded-lg bg-gray-50 p-3'>
                  {item.job.deletedAt ? (
                    <p className='font-medium'>{item.job.title} (deleted)</p>
                  ) : (
                    <Link
                      href={`/job/${item.job.id}`}
                      className='font-medium text-blue-600'
                    >
                      {item.job.title}
                      {item.job.hiddenAt && " (hidden)"}
                    </Link>
                  )}
                  <p className='line-clamp-3 break-words text-gray-600'>
                    {item.job.description}
                  </p>
                </div>
              )}
              {item.review && (
                <div className='space-y-1 rounded-lg bg-gray-50 p-3'>
                  <p className='break-words text-gray-600'>
                    Review by the {item.review.author} on {item.review.jobTitle}
                    {item.review.removed && " (removed)"}
                  </p>
                  <Stars value={item.review.rating ?? 0} />
                  <p className='break-words'>{item.review.text}</p>
                </div>
              )}
              {item.messages.length > 0 && (
                <ol className='space-y-1 rounded-lg bg-gray-50 p-3'>
                  {item.messages.map((entry) => (
                    <li
                      key={entry.id}
                      className={cn(
                        "break-words rounded px-2 py-1",
                        entry.reported && "bg-red-100 font-medium"
                      )}
                    >
                      {entry.author}: {entry.body}
                      {entry.deletedAt && (
                        <span className='text-gray-500'> (deleted)</span>
                      )}
                      {entry.revisions?.map((earlier) => (
                        <span
                          key={earlier.replacedAt}
                          className='block pl-4 text-gray-500'
                        >
                          Before editing: {earlier.body || "(no text)"}
                        </span>
                      ))}
                      {entry.hasPhoto && (
                        // Served by our own route, which checks who is asking
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/chat-photo/${entry.id}`}
                          alt={`Sent by ${entry.author}`}
                          className='mt-1 max-h-48 rounded-lg'
                        />
                      )}
                    </li>
                  ))}
                </ol>
              )}
              {item.resolution && (
                <p className='text-gray-600'>Closed: {item.resolution}</p>
              )}
              <div className='flex flex-wrap gap-2'>
                {item.job && !item.job.deletedAt && (
                  <JobVisibility
                    actions={actions}
                    jobId={item.job.id}
                    hidden={!!item.job.hiddenAt}
                  />
                )}
                {item.review && !item.review.removed && (
                  <NoteAction
                    label='Remove Review'
                    title='Remove this review?'
                    description='It disappears and ratings are recalculated. Its author cannot write another.'
                    destructive
                    disabled={actions.isBusy}
                    run={(note) =>
                      actions.removeReview.mutateAsync({
                        applicationId: item.review!.applicationId,
                        author: item.review!.author,
                        note,
                      })
                    }
                  />
                )}
                {!item.reported.isAdmin && !item.reported.deleted && (
                  <AccountActions
                    actions={actions}
                    userId={item.reported.id}
                    name={item.reported.name}
                    banned={item.reported.banned}
                  />
                )}
                {item.status === "open" &&
                  (["resolved", "dismissed"] as const).map((outcome) => (
                    <NoteAction
                      key={outcome}
                      label={outcome === "resolved" ? "Resolve" : "Dismiss"}
                      title={
                        outcome === "resolved"
                          ? "Mark this report as dealt with?"
                          : "Dismiss this report?"
                      }
                      description='It leaves the open list. The reporter is told the outcome, not your reason.'
                      disabled={actions.isBusy}
                      run={(note) =>
                        actions.closeReport.mutateAsync({
                          reportId: item.id,
                          status: outcome,
                          note,
                        })
                      }
                    />
                  ))}
              </div>
            </CardContent>
          </Card>
        ))
      )}
      <LoadMore query={query} />
    </div>
  );
}
