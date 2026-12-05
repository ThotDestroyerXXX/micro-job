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
import { cn, formatDateShort } from "@/lib/utils";
import { getApplicationStatusColor } from "@/modules/job/utils/job-status";
import { useTRPC } from "@/trpc/client";
import Loaded from "../components/loaded";
import { EmptyLine, LinkRow, Panel, Rows } from "../components/panel";

const TURNED_DOWN = ["rejected", "cancelled"];

function ApplicationList() {
  const trpc = useTRPC();
  const {
    data: { items },
  } = useSuspenseQuery(trpc.dashboard.recentActivity.queryOptions());

  if (items.length === 0) {
    return (
      <EmptyLine>
        Nothing waiting or finished. <Link href='/job'>Browse jobs</Link>
      </EmptyLine>
    );
  }

  return (
    <Rows>
      {items.map(({ job, job_application, employer }) => {
        const { status } = getApplicationStatusColor(
          job_application.status ?? "",
          job.start_date ?? "",
          job.end_date ?? ""
        );
        return (
          <LinkRow key={job_application.id} href={`/job/${job.id}`}>
            <ItemContent className='min-w-0'>
              <ItemTitle className='block w-full break-words'>
                {job.title}
              </ItemTitle>
              <ItemDescription className='text-wrap break-words'>
                {employer} · applied{" "}
                {formatDateShort(job_application.applied_at ?? "")}
              </ItemDescription>
            </ItemContent>
            <ItemActions>
              <Badge
                variant='outline'
                className={cn(
                  "capitalize",
                  TURNED_DOWN.includes(status) && "text-destructive"
                )}
              >
                {status}
              </Badge>
            </ItemActions>
          </LinkRow>
        );
      })}
    </Rows>
  );
}

export default function RecentActivity() {
  return (
    <Panel title='My applications' href='/applications'>
      <Loaded>
        <ApplicationList />
      </Loaded>
    </Panel>
  );
}
