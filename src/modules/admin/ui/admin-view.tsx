"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { REPORT_STATUSES, ReportStatus } from "@/db/enums";
import { cn, formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AccountActions from "./account-actions";
import NoteAction from "./note-action";
import { AdminActions, useAdminActions } from "./use-admin-actions";

const Empty = ({ text }: Readonly<{ text: string }>) => (
  <p className='rounded-xl bg-white p-8 text-center text-gray-500 shadow'>
    {text}
  </p>
);

function JobVisibility({
  actions,
  jobId,
  hidden,
}: Readonly<{ actions: AdminActions; jobId: string; hidden: boolean }>) {
  return hidden ? (
    <NoteAction
      label='Restore Job'
      title='Make this job public again?'
      description='The owner is told.'
      disabled={actions.isBusy}
      run={(note) => actions.restoreJob.mutateAsync({ jobId, note })}
    />
  ) : (
    <NoteAction
      label='Hide Job'
      title='Hide this job from the public?'
      description='The owner sees your reason. Applications are kept, but nobody can be accepted until it is restored.'
      destructive
      disabled={actions.isBusy}
      run={(note) => actions.hideJob.mutateAsync({ jobId, note })}
    />
  );
}

function Reports({ actions }: Readonly<{ actions: AdminActions }>) {
  const trpc = useTRPC();
  const [status, setStatus] = useState<ReportStatus>("open");
  const reports = useQuery(trpc.admin.reports.queryOptions({ status }));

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

      {!reports.data ? (
        <Empty text={reports.error?.message ?? "Loading..."} />
      ) : reports.data.length === 0 ? (
        <Empty text={`No ${status} reports.`} />
      ) : (
        reports.data.map((item) => (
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
                {!item.reported.isAdmin && (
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
                      description='It leaves the open list.'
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
    </div>
  );
}

export default function AdminView() {
  const trpc = useTRPC();
  const actions = useAdminActions();
  const moderation = useQuery(trpc.admin.moderation.queryOptions());
  const banned = moderation.data?.banned ?? [];
  const hidden = moderation.data?.hidden ?? [];
  const log = moderation.data?.actions ?? [];

  return (
    <div className='min-h-screen max-w-4xl mx-auto p-4 sm:p-6 space-y-6'>
      <h1 className='text-3xl font-bold text-gray-900'>Moderation</h1>
      <Tabs defaultValue='reports'>
        <TabsList className='grid h-full w-full grid-cols-2 sm:grid-cols-4 bg-white shadow'>
          <TabsTrigger value='reports'>Reports</TabsTrigger>
          <TabsTrigger value='accounts'>
            Suspended ({banned.length})
          </TabsTrigger>
          <TabsTrigger value='jobs'>Hidden jobs ({hidden.length})</TabsTrigger>
          <TabsTrigger value='log'>Log</TabsTrigger>
        </TabsList>

        <TabsContent value='reports' className='mt-4'>
          <Reports actions={actions} />
        </TabsContent>

        <TabsContent value='accounts' className='mt-4 space-y-3'>
          {banned.length === 0 && <Empty text='No suspended accounts.' />}
          {banned.map((person) => (
            <div
              key={person.id}
              className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow'
            >
              <div className='min-w-0'>
                <Link
                  href={`/users/${person.id}`}
                  className='font-medium text-blue-600'
                >
                  {person.name}
                </Link>
                <p className='break-words text-sm text-gray-600'>
                  {person.reason}
                </p>
              </div>
              <AccountActions
                actions={actions}
                userId={person.id}
                name={person.name}
                banned
              />
            </div>
          ))}
        </TabsContent>

        <TabsContent value='jobs' className='mt-4 space-y-3'>
          {hidden.length === 0 && <Empty text='No hidden jobs.' />}
          {hidden.map((found) => (
            <div
              key={found.id}
              className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow'
            >
              <div className='min-w-0'>
                <Link
                  href={`/job/${found.id}`}
                  className='font-medium text-blue-600'
                >
                  {found.title}
                </Link>
                <p className='break-words text-sm text-gray-600'>
                  {found.reason}
                </p>
              </div>
              <JobVisibility actions={actions} jobId={found.id} hidden />
            </div>
          ))}
        </TabsContent>

        <TabsContent value='log' className='mt-4'>
          {log.length === 0 ? (
            <Empty text='Nothing has been done yet.' />
          ) : (
            <ol className='divide-y rounded-xl bg-white px-4 text-sm shadow'>
              {log.map((entry) => (
                <li key={entry.id} className='py-3 break-words'>
                  <span className='font-medium capitalize'>
                    {entry.action.replace("_", " ")}
                  </span>
                  : {entry.summary}
                  <p className='text-gray-600'>{entry.note}</p>
                  <p className='text-xs text-gray-400'>
                    {entry.admin ?? "A former administrator"} ·{" "}
                    {formatDateShort(entry.createdAt)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
