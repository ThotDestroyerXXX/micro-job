"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import Loaded from "@/components/loaded";
import { CategoryIcon } from "@/lib/job-categories";
import { jobSearchHref } from "@/modules/job/config/job-list.config";
import { useTRPC } from "@/trpc/client";

function List() {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.job.categoryCounts.queryOptions());

  return (
    // The gap shows the border colour, which draws the lines in both layouts
    <ul className='grid gap-px overflow-hidden rounded-md border bg-border sm:grid-cols-2'>
      {data.map(({ category, open }) => (
        <li key={category} className='bg-card'>
          <Link
            href={jobSearchHref({ category })}
            className='flex h-full items-center gap-3 px-4 py-3 text-sm outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
          >
            <CategoryIcon
              category={category}
              className='size-4 shrink-0 text-muted-foreground'
            />
            <span className='min-w-0 flex-1'>{category}</span>
            <span className='shrink-0 text-muted-foreground tabular-nums'>
              {open} job{open === 1 ? "" : "s"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Categories() {
  return (
    <section className='space-y-3'>
      <h2 className='text-lg font-semibold'>Categories</h2>
      <Loaded rows={5}>
        <List />
      </Loaded>
    </section>
  );
}
