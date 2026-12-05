"use client";
import Link from "next/link";
import type { inferRouterOutputs } from "@trpc/server";
import { Stars } from "@/components/rating";
import { cn } from "@/lib/utils";
import type { AppRouter } from "@/trpc/routers/_app";
import AccountActions from "./account-actions";
import JobVisibility from "./job-visibility";
import NoteAction from "./note-action";
import type { AdminActions } from "./use-admin-actions";

type Report =
  inferRouterOutputs<AppRouter>["admin"]["reports"]["items"][number];

const link = "font-medium break-words text-primary underline";
const quoted = "space-y-1 rounded-md border bg-card p-3";

/** What was reported, as it stands, and nothing else of any conversation. */
function Reported({ item }: Readonly<{ item: Report }>) {
  return (
    <>
      {item.job && (
        <div className={quoted}>
          {item.job.deletedAt ? (
            <p className='font-medium break-words'>
              {item.job.title} (deleted)
            </p>
          ) : (
            <Link href={`/job/${item.job.id}`} className={link}>
              {item.job.title}
              {item.job.hiddenAt && " (hidden)"}
            </Link>
          )}
          <p className='line-clamp-3 break-words text-muted-foreground'>
            {item.job.description}
          </p>
        </div>
      )}
      {item.review && (
        <div className={quoted}>
          <p className='break-words text-muted-foreground'>
            Review by the {item.review.author} on {item.review.jobTitle}
            {item.review.removed && " (removed)"}
          </p>
          <Stars value={item.review.rating ?? 0} />
          <p className='break-words'>{item.review.text}</p>
        </div>
      )}
      {item.messages.length > 0 && (
        <ol aria-label='Messages around the report' className={quoted}>
          {item.messages.map((entry) => (
            <li
              key={entry.id}
              className={cn(
                "rounded-sm px-2 py-1 break-words",
                entry.reported && "bg-red-50 font-medium text-red-900"
              )}
            >
              {entry.author}: {entry.body}
              {entry.deletedAt && (
                <span className='text-muted-foreground'> (deleted)</span>
              )}
              {entry.revisions?.map((earlier) => (
                <span
                  key={earlier.replacedAt}
                  className='block pl-4 text-muted-foreground'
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
                  className='mt-1 max-h-48 max-w-full rounded-sm'
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function Actions({
  item,
  actions,
}: Readonly<{ item: Report; actions: AdminActions }>) {
  return (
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
          label='Remove review'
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
  );
}

export default function ReportDetail({
  item,
  actions,
}: Readonly<{ item: Report; actions: AdminActions }>) {
  return (
    <div className='space-y-3'>
      <p className='break-words'>
        Reported by {item.reporter}. About{" "}
        <Link href={`/users/${item.reported.id}`} className={link}>
          {item.reported.name}
        </Link>
        {item.reported.banned && " (suspended)"}
        {item.reported.deleted && " (account deleted)"}.
      </p>
      <p className='border-l-2 pl-3 break-words whitespace-pre-wrap'>
        {item.details}
      </p>
      <Reported item={item} />
      {item.resolution && (
        <p className='break-words text-muted-foreground'>
          Closed: {item.resolution}
        </p>
      )}
      <Actions item={item} actions={actions} />
    </div>
  );
}
