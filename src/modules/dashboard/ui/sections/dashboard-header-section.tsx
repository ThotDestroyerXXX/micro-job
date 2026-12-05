"use client";
import Link from "next/link";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTRPC } from "@/trpc/client";
import { factsLine } from "../../utils/text";
import Greeting from "../components/greeting";

function Facts() {
  const trpc = useTRPC();
  const { data: needs } = useSuspenseQuery(
    trpc.dashboard.needsAction.queryOptions()
  );
  const { data: upcoming } = useSuspenseQuery(
    trpc.dashboard.upcoming.queryOptions()
  );
  const first = upcoming.items[0]?.next;
  return factsLine(
    needs.items.length,
    first?.date ? { date: first.date, time: first.time } : null
  );
}

export default function DashboardHeader({
  name,
  isNew,
}: Readonly<{ name: string; isNew: boolean }>) {
  return (
    <header className='flex flex-wrap items-end justify-between gap-4'>
      <div className='min-w-0'>
        <h1 className='text-2xl font-semibold tracking-tight break-words'>
          <Greeting />, {name.split(" ")[0]}
        </h1>
        <div className='mt-1 text-sm text-muted-foreground'>
          {isNew ? (
            "Welcome to MicroJob. Here is how to start."
          ) : (
            <ErrorBoundary fallback={null}>
              <Suspense fallback={<Skeleton className='h-5 w-64 bg-muted' />}>
                <Facts />
              </Suspense>
            </ErrorBoundary>
          )}
        </div>
      </div>
      <div className='flex gap-2 max-sm:w-full'>
        <Button asChild className='max-sm:flex-1'>
          <Link href='/job/create'>
            <Plus />
            Post a job
          </Link>
        </Button>
        <Button asChild variant='outline' className='max-sm:flex-1'>
          <Link href='/job'>
            <Search />
            Find work
          </Link>
        </Button>
      </div>
    </header>
  );
}
