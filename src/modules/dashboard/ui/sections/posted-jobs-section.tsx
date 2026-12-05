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
import type { JobStatus } from "@/modules/job/utils/job-status";
import { useTRPC } from "@/trpc/client";
import { weekdayDate } from "../../utils/text";
import Loaded from "../components/loaded";
import { EmptyLine, LinkRow, Panel, Rows } from "../components/panel";

const STATES: Record<JobStatus, string> = {
  active: "Open",
  closed: "Closed",
  completed: "Completed",
  expired: "Deadline passed",
};

function PostedList() {
  const trpc = useTRPC();
  const {
    data: { items },
  } = useSuspenseQuery(trpc.dashboard.postedJobs.queryOptions());

  if (items.length === 0) {
    return (
      <EmptyLine>
        None of your jobs is open. <Link href='/job/create'>Post a task</Link>
      </EmptyLine>
    );
  }

  return (
    <Rows>
      {items.map((job) => (
        <LinkRow key={job.id} href={`/job/manage-applications/${job.id}`}>
          <ItemContent className='min-w-0'>
            <ItemTitle className='block w-full break-words'>
              {job.title}
            </ItemTitle>
            <ItemDescription className='text-wrap'>
              {job.filled} of {job.workersNeeded ?? 1} filled
              {job.status === "active" &&
                job.expiresAt &&
                ` · apply by ${weekdayDate(job.expiresAt)}`}
            </ItemDescription>
          </ItemContent>
          <ItemActions>
            {job.pending > 0 ? (
              <Badge
                variant='outline'
                className='border-amber-300 bg-amber-50 text-amber-900'
              >
                {job.pending} to answer
              </Badge>
            ) : (
              <Badge variant='outline'>
                {job.hidden ? "Hidden by a moderator" : STATES[job.status]}
              </Badge>
            )}
          </ItemActions>
        </LinkRow>
      ))}
    </Rows>
  );
}

export default function PostedJobsSection() {
  return (
    <Panel title='My posted jobs' href='/job/manage-applications'>
      <Loaded>
        <PostedList />
      </Loaded>
    </Panel>
  );
}
