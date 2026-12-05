"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import type { DistanceUnit } from "@/lib/geo";
import { areaLabel } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import { pay } from "@/lib/money";
import { recommendationReason } from "../../utils/text";
import { EmptyLine, LinkRow, Panel, Rows } from "@/components/panel";

/** Suggestions. The dashboard has loaded them before it shows. */
export default function RecommendedJob({
  unit,
  hideWhenEmpty = false,
}: Readonly<{ unit: DistanceUnit; hideWhenEmpty?: boolean }>) {
  const trpc = useTRPC();
  const {
    data: { recommended },
  } = useSuspenseQuery(trpc.dashboard.getDashboardData.queryOptions());
  const none = recommended.jobs.length === 0;
  if (hideWhenEmpty && none && !recommended.paused) return null;

  let content;
  if (recommended.paused) {
    content = (
      <EmptyLine>
        You switched off &ldquo;Accepting new jobs&rdquo;, so nothing is
        suggested. <Link href='/profile#availability'>Change it on your profile</Link>
      </EmptyLine>
    );
  } else if (none) {
    content = (
      <EmptyLine>
        Nothing to suggest right now. <Link href='/job'>Browse all jobs</Link>
      </EmptyLine>
    );
  } else {
    content = (
      <Rows>
        {recommended.jobs.map((item) => (
          <LinkRow key={item.job.id} href={`/job/${item.job.id}`}>
            <ItemContent className='min-w-0'>
              <ItemTitle className='block w-full break-words'>
                {item.job.title}
              </ItemTitle>
              <ItemDescription className='text-wrap break-words'>
                {item.employer} · {areaLabel(item.job)}
              </ItemDescription>
              <p className='text-xs text-muted-foreground'>
                {recommendationReason(
                  {
                    ...item,
                    remote: item.job.location_type === "remote",
                  },
                  unit
                )}
              </p>
            </ItemContent>
            <ItemActions className='text-sm font-medium tabular-nums'>
              {pay(item.job.pay_amount, item.job.pay_type)}
            </ItemActions>
          </LinkRow>
        ))}
      </Rows>
    );
  }

  return (
    <Panel title='Recommended for you' href='/job'>
      {content}
    </Panel>
  );
}
