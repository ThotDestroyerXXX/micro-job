"use client";
import { Suspense, useId } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LinkRow, Rows } from "@/components/panel";
import {
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/ui/item";
import { pay } from "@/lib/money";
import { areaLabel } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";

interface Props {
  jobId: string;
  title: string;
}

function List({ jobId, title }: Readonly<Props>) {
  const id = useId();
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.job.moreFromEmployer.queryOptions({ jobId })
  );
  if (data.length === 0) return null;

  return (
    <section aria-labelledby={id}>
      <h2 id={id} className='p-4 pb-2 text-base font-semibold sm:px-6 sm:pt-6'>
        {title}
      </h2>
      <div className='pb-2 sm:px-2'>
        <Rows>
          {data.map((job) => (
            <LinkRow key={job.id} href={`/job/${job.id}`}>
              <ItemContent className='min-w-0'>
                <ItemTitle className='block w-full break-words'>
                  {job.title}
                </ItemTitle>
                <ItemDescription className='text-wrap break-words'>
                  {areaLabel(job)}
                </ItemDescription>
              </ItemContent>
              <ItemActions className='text-sm font-medium tabular-nums'>
                {pay(job.pay_amount, job.pay_type)}
              </ItemActions>
            </LinkRow>
          ))}
        </Rows>
      </div>
    </section>
  );
}

/**
 * A few other jobs the same person has open, shown only when there are any. The
 * job itself never waits for them, nor fails with them.
 */
export default function MoreJobs(props: Readonly<Props>) {
  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <List {...props} />
      </Suspense>
    </ErrorBoundary>
  );
}
