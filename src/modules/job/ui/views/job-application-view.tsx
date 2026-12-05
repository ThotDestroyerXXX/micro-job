"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/page-header";
import Rating from "@/components/rating";
import StatusBadge from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import UserAvatar from "@/components/user-avatar";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn, formatDateShort } from "@/lib/utils";
import { applicationState } from "@/modules/application/utils/status";
import { useTRPC } from "@/trpc/client";
import {
  APPLICANT_TABS,
  applicantsIn,
  ApplicantTab,
  asksOwner,
  openingTab,
} from "../../utils/applicants";
import { getJobStatus } from "../../utils/job-status";
import { JOB_STATUS_LABELS } from "../../utils/labels";
import ApplicantDetail from "../components/manage-applications/detail/applicant-detail";
import type {
  Applying,
  OwnJobData,
} from "../components/manage-applications/detail/types";

/** From here up the list and the chosen applicant are side by side. */
const BESIDE = "(min-width: 64rem)";

/** The chosen applicant lives in the address, so that it can be linked to. */
const choose = (id: string | null, add = false) => {
  const address = id
    ? `?applicant=${encodeURIComponent(id)}`
    : window.location.pathname;
  window.history[add ? "pushState" : "replaceState"](null, "", address);
};

function Entry({
  item,
  job,
  current,
  onChoose,
}: Readonly<{
  item: Applying;
  job: OwnJobData["job"];
  current: boolean;
  onChoose: () => void;
}>) {
  const state = applicationState(
    item.application.status,
    job.start_date,
    job.end_date,
    !!item.application.completion_requested_at
  );
  return (
    <li>
      <button
        type='button'
        aria-current={current}
        onClick={onChoose}
        className={cn(
          "flex w-full cursor-pointer items-start gap-3 p-3 text-left outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          current && "bg-accent"
        )}
      >
        <UserAvatar image={item.user.image} alt='' className='size-9' />
        <div className='min-w-0 flex-1 space-y-1 text-sm'>
          <p className='font-medium break-words'>{item.user.name}</p>
          <Rating value={item.user.rating} />
          <div className='flex flex-wrap gap-1'>
            <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
            {asksOwner(item) && (
              <StatusBadge tone='waiting'>Needs your answer</StatusBadge>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}

export default function JobApplicationView({ id }: Readonly<{ id: string }>) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.job.getOwnJob.queryOptions({ jobId: id })
  );
  const { job, applications, applicationCounts: counts } = data;
  const chosen = useSearchParams().get("applicant");
  const beside = useMediaQuery(BESIDE);
  // Chosen once, so that a decision does not move the owner to another tab
  const [tab, setTab] = useState<ApplicantTab>(() =>
    openingTab(applications, chosen)
  );

  const shown = applicantsIn(applications, tab);
  const picked = applications.find((item) => item.application.id === chosen);
  const detail = picked ?? (beside ? shown[0] : undefined);
  const status = getJobStatus(
    job.expires_at,
    job.end_date,
    counts.accepted,
    job.is_active,
    counts.working
  ).status;

  return (
    <main className='mx-auto min-h-screen max-w-6xl space-y-4 p-4 sm:p-6'>
      <Button asChild variant='link' className='h-auto p-0 has-[>svg]:px-0'>
        <Link href='/job/manage-applications'>
          <ArrowLeft />
          My jobs
        </Link>
      </Button>
      <PageHeader
        title={job.title ?? "Job"}
        description={`${JOB_STATUS_LABELS[status]} · ${counts.accepted} of ${job.workers_needed ?? 1} filled · ${counts.total} application${counts.total === 1 ? "" : "s"} · posted ${formatDateShort(job.createdAt ?? "")}`}
      >
        <Button asChild variant='outline'>
          <Link href={`/job/${job.id}`}>View job</Link>
        </Button>
      </PageHeader>

      {applications.length === 0 ? (
        <Empty className='rounded-md border bg-card'>
          <EmptyDescription>No one has applied to this job yet.</EmptyDescription>
        </Empty>
      ) : (
        <Tabs
          value={tab}
          onValueChange={(value) => {
            setTab(value as ApplicantTab);
            choose(null);
          }}
        >
          <TabsList
            className={cn(
              "h-auto w-full justify-start gap-1 border bg-card p-1",
              picked && "max-lg:hidden"
            )}
          >
            {APPLICANT_TABS.map((item) => (
              <TabsTrigger
                key={item.id}
                value={item.id}
                className='flex-none data-[state=active]:bg-accent data-[state=active]:shadow-none'
              >
                {item.label} ({applicantsIn(applications, item.id).length})
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent
            value={tab}
            className='grid gap-4 pt-2 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start'
          >
            <div className={cn("min-w-0", picked && "max-lg:hidden")}>
              {shown.length === 0 ? (
                <Empty className='rounded-md border bg-card p-5 md:p-5'>
                  <EmptyDescription>Nobody here.</EmptyDescription>
                </Empty>
              ) : (
                <ul
                  aria-label='Applicants'
                  className='divide-y overflow-hidden rounded-md border bg-card'
                >
                  {shown.map((item) => (
                    <Entry
                      key={item.application.id}
                      item={item}
                      job={job}
                      current={item === detail}
                      // On a phone the list is a page of its own to return to
                      onChoose={() => choose(item.application.id, !beside)}
                    />
                  ))}
                </ul>
              )}
            </div>
            {detail && (
              <ApplicantDetail
                key={detail.application.id}
                item={detail}
                job={job}
                onDecide={() => choose(detail.application.id)}
                onBack={() => choose(null)}
              />
            )}
          </TabsContent>
        </Tabs>
      )}
    </main>
  );
}
