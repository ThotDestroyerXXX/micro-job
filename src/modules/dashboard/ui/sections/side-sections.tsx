"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import Rating from "@/components/rating";
import UserAvatar from "@/components/user-avatar";
import { useTRPC } from "@/trpc/client";
import type { DashboardProfile } from "../../utils/profile";
import { money } from "@/lib/money";
import { earningsSummary } from "../../utils/text";
import Loaded from "@/components/loaded";
import { Panel } from "@/components/panel";

function Records() {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.application.reputation.queryOptions()
  );
  const sides = [
    { label: "As a worker", record: data.worker, unit: "job" },
    { label: "As an employer", record: data.employer, unit: "hire" },
  ];

  return (
    <dl className='divide-y border-t text-sm'>
      {sides.map(({ label, record, unit }) => (
        <div key={label} className='space-y-0.5 px-4 py-3'>
          <dt className='font-medium'>{label}</dt>
          <dd className='flex flex-wrap justify-between gap-x-3 text-muted-foreground'>
            <Rating value={record.rating} count={record.reviews} />
            <span>
              {record.completed} {unit}
              {record.completed === 1 ? "" : "s"} completed
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ProfilePanel({
  profile,
}: Readonly<{ profile: DashboardProfile }>) {
  return (
    <Panel title='You' href='/profile' linkLabel='View profile'>
      <div className='flex items-center gap-3 px-4 py-3'>
        <UserAvatar image={profile.image} alt='' />
        <p className='min-w-0 font-medium break-words'>{profile.name}</p>
      </div>
      <Loaded>
        <Records />
      </Loaded>
    </Panel>
  );
}

/** Only while something is missing. */
export function CompletionPanel({
  profile,
}: Readonly<{ profile: DashboardProfile }>) {
  if (profile.completion >= 100) return null;
  return (
    <Panel title={`Profile ${profile.completion}% complete`}>
      <div className='space-y-3 p-4 text-sm'>
        <Progress
          value={profile.completion}
          indicatorColor='bg-primary'
          aria-label='Profile completion'
          className='h-1.5'
        />
        <p className='text-muted-foreground'>
          Still missing: {profile.missing.join(", ")}.
        </p>
        <Button asChild size='sm' variant='outline'>
          <Link href='/profile'>Complete Profile</Link>
        </Button>
      </div>
    </Panel>
  );
}

function Totals() {
  const trpc = useTRPC();
  const {
    data: { months },
  } = useSuspenseQuery(trpc.application.earnings.queryOptions());
  const { thisMonth, unpaid } = earningsSummary(months);

  return (
    <dl className='divide-y text-sm'>
      {[
        { label: "Earned this month", value: thisMonth },
        { label: "Not yet received", value: unpaid },
      ].map(({ label, value }) => (
        <div key={label} className='flex justify-between gap-3 px-4 py-3'>
          <dt className='text-muted-foreground'>{label}</dt>
          <dd className='font-semibold tabular-nums'>{money(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function EarningsPanel() {
  return (
    <Panel title='Earnings' href='/earnings'>
      <Loaded>
        <Totals />
      </Loaded>
    </Panel>
  );
}

const SHORTCUTS = [
  { href: "/saved", label: "Saved jobs" },
  { href: "/applications", label: "Applications" },
  { href: "/job/manage-applications", label: "My jobs" },
  { href: "/earnings", label: "Earnings" },
  { href: "/profile", label: "Profile" },
];

export function ShortcutsPanel() {
  return (
    <Panel title='Shortcuts'>
      <ul className='divide-y text-sm'>
        {SHORTCUTS.map(({ href, label }) => (
          <li key={href}>
            <Link href={href} className='block px-4 py-2.5 hover:bg-accent/50'>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const never = () => () => {};

const localDay = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
};

function WorkDays() {
  const trpc = useTRPC();
  const {
    data: { workDates },
  } = useSuspenseQuery(trpc.dashboard.upcoming.queryOptions());
  // "Today" is the visitor's, which the server cannot know
  const inBrowser = useSyncExternalStore(
    never,
    () => true,
    () => false
  );
  if (!inBrowser) return <Skeleton className='m-4 h-64 bg-muted' />;

  return (
    <div className='flex flex-col items-center pb-3'>
      <Calendar
        weekStartsOn={1}
        showOutsideDays={false}
        modifiers={{ work: workDates.map(localDay) }}
        modifiersClassNames={{
          work: "bg-primary font-semibold text-primary-foreground",
        }}
        classNames={{
          day: "flex size-(--cell-size) flex-1 items-center justify-center rounded-md text-sm",
          today: "border border-primary",
        }}
        className='[--cell-size:--spacing(9)]'
      />
      <p className='px-4 text-xs text-muted-foreground'>
        Filled days have accepted work.
      </p>
    </div>
  );
}

export function CalendarPanel() {
  return (
    <Panel title='Work days'>
      <Loaded rows={4}>
        <WorkDays />
      </Loaded>
    </Panel>
  );
}
