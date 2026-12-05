"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { areaLabel, cn } from "@/lib/utils";
import { getApplicationStatusColor } from "@/modules/job/utils/job-status";
import { useTRPC } from "@/trpc/client";
import { pay } from "../../utils/text";
import Loaded from "../components/loaded";
import { EmptyLine, LinkRow, Panel, Rows } from "../components/panel";

// How accepted work stands, in the words of this list. The marked ones wait for
// somebody
const STATES: Record<string, { label: string; waiting?: boolean }> = {
  accepted: { label: "Starts later" },
  "in progress": { label: "In progress" },
  "awaiting confirmation": { label: "Awaiting confirmation", waiting: true },
  "work ended": { label: "Needs to be marked done", waiting: true },
};

const part = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    ...options,
    timeZone: "UTC",
  });

/** The day a row is about, large enough to scan down the list. */
function DayBlock({ day }: Readonly<{ day: string | null }>) {
  return (
    <div className='flex w-11 shrink-0 flex-col items-center leading-tight'>
      {day ? (
        <>
          <span className='text-xs text-muted-foreground'>
            {part(day, { weekday: "short" })}
          </span>{" "}
          <span className='text-xl font-semibold'>
            {part(day, { day: "numeric" })}
          </span>{" "}
          <span className='text-xs text-muted-foreground'>
            {part(day, { month: "short" })}
          </span>
        </>
      ) : (
        <span className='text-xs text-muted-foreground'>No date</span>
      )}
    </div>
  );
}

function UpcomingList() {
  const trpc = useTRPC();
  const {
    data: { items },
  } = useSuspenseQuery(trpc.dashboard.upcoming.queryOptions());

  if (items.length === 0) {
    return (
      <EmptyLine>
        No accepted work. <Link href='/job'>Find a job</Link>
      </EmptyLine>
    );
  }

  return (
    <Rows>
      {items.map(({ job, job_application, employer, next }) => {
        const { status } = getApplicationStatusColor(
          "accepted",
          job.start_date ?? "",
          job.end_date ?? "",
          !!job_application.completion_requested_at
        );
        const state = STATES[status];
        return (
          <LinkRow key={job_application.id} href='/applications?tab=accepted'>
            <DayBlock day={next.date ?? job.start_date} />
            <ItemContent className='min-w-0 items-start'>
              <ItemTitle className='block w-full break-words'>
                {job.title}
              </ItemTitle>
              <ItemDescription className='text-wrap break-words'>
                {next.time ?? "Time to be agreed"} · {employer} ·{" "}
                {areaLabel(job)}
              </ItemDescription>
              <Badge
                variant='outline'
                className={cn(
                  state.waiting &&
                    "border-amber-300 bg-amber-50 text-amber-900"
                )}
              >
                {state.label}
              </Badge>
            </ItemContent>
            <ItemActions className='text-sm font-medium tabular-nums'>
              {pay(job.pay_amount, job.pay_type)}
            </ItemActions>
          </LinkRow>
        );
      })}
    </Rows>
  );
}

export default function UpcomingJob() {
  return (
    <Panel title='Upcoming work' href='/applications?tab=accepted'>
      <Loaded rows={3}>
        <UpcomingList />
      </Loaded>
    </Panel>
  );
}
