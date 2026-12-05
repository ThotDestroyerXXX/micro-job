"use client";
import { useDeferredValue, useState } from "react";
import Link from "next/link";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import LoadMore from "@/components/load-more";
import PageHeader from "@/components/page-header";
import { Facts } from "@/components/section";
import StatusBadge from "@/components/status-badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pay } from "@/lib/money";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { areaLabel, cn, formatDateShort } from "@/lib/utils";
import ContactButtons from "@/modules/chat/ui/contact-buttons";
import { useTRPC } from "@/trpc/client";
import type { AppRouter } from "@/trpc/routers/_app";
import { APPLICATION_TABS, ApplicationTab } from "../../config/lists";
import { applicationState } from "../../utils/status";
import {
  EngagementNow,
  EngagementRest,
} from "../components/engagement-panel";

type Item =
  inferRouterOutputs<AppRouter>["application"]["mine"]["items"][number];

/**
 * One application. How it stands and what it asks stay in view; the rest opens.
 */
function Application({ item }: Readonly<{ item: Item }>) {
  const { application, job, employer, engagement, contact } = item;
  const state = applicationState(
    application.status,
    job.start_date,
    job.end_date,
    !!application.completion_requested_at
  );
  const end =
    job.end_date && job.end_date !== job.start_date
      ? ` – ${formatDateShort(job.end_date)}`
      : "";
  const shared = {
    engagement,
    payType: job.pay_type,
    payAmount: Number(job.pay_amount ?? 0),
    other: employer.name,
  };

  return (
    <AccordionItem
      value={application.id}
      role='article'
      aria-label={job.title ?? "Application"}
    >
      {/* A gap, not margins: an empty part then takes no room */}
      <div className='flex flex-col gap-3 p-4 pb-2'>
        <div className='flex flex-wrap items-start justify-between gap-2'>
          <div className='min-w-0 flex-1 basis-56'>
            <h2 className='font-semibold break-words'>
              <Link href={`/job/${job.id}`} className='hover:underline'>
                {job.title}
              </Link>
            </h2>
            <p className='text-sm text-muted-foreground break-words'>
              <Link href={`/users/${employer.id}`} className='hover:underline'>
                {employer.name}
              </Link>{" "}
              · applied {formatDateShort(application.applied_at ?? "")}
            </p>
          </div>
          <div className='flex items-center gap-3'>
            <span className='text-sm font-medium tabular-nums'>
              {pay(job.pay_amount, job.pay_type)}
            </span>
            <StatusBadge tone={state.tone}>{state.label}</StatusBadge>
          </div>
        </div>
        <EngagementNow {...shared} />
      </div>

      <AccordionTrigger className='flex-none items-center justify-start gap-1 px-4 pt-0 pb-3 text-muted-foreground'>
        Details
      </AccordionTrigger>
      <AccordionContent className='space-y-4 border-t px-4 pt-4'>
        <Facts
          items={[
            [
              "Work dates",
              job.start_date
                ? `${formatDateShort(job.start_date)}${end}`
                : "Not set",
            ],
            ["Where", areaLabel(job)],
            application.application_reason
              ? ["Your message", application.application_reason]
              : null,
          ]}
        />
        <ContactButtons applicationId={application.id} contact={contact} />
        <EngagementRest {...shared} />
        {application.status === "withdrawn" && (
          <Button asChild size='sm' variant='outline'>
            <Link href={`/job/${job.id}`}>View job to apply again</Link>
          </Button>
        )}
      </AccordionContent>
    </AccordionItem>
  );
}

export default function ApplicationsView({
  initialTab,
}: Readonly<{ initialTab: ApplicationTab }>) {
  const trpc = useTRPC();
  const [tab, setTab] = useState<ApplicationTab>(initialTab);
  // The previous tab stays on screen while the next one loads
  const shownTab = useDeferredValue(tab);
  const query = useSuspenseInfiniteQuery(
    trpc.application.mine.infiniteQueryOptions({ tab: shownTab }, offsetPaging)
  );
  const { pages } = query.data;
  const counts = pages[0].counts;
  const shown = loadedItems(pages, (item) => item.application.id);

  return (
    <main className='mx-auto min-h-screen max-w-4xl space-y-4 p-4 sm:p-6'>
      <PageHeader
        title='My applications'
        description='The work you asked for and took on.'
      />

      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as ApplicationTab)}
      >
        <TabsList className='h-auto w-full flex-wrap justify-start gap-1 border bg-card p-1'>
          {APPLICATION_TABS.map(({ id, label }) => (
            <TabsTrigger
              key={id}
              value={id}
              className='flex-none data-[state=active]:bg-accent data-[state=active]:shadow-none'
            >
              {label} ({counts[id]})
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent
          value={tab}
          className={cn(
            "space-y-4 pt-2 transition-opacity",
            tab !== shownTab && "opacity-60"
          )}
        >
          {shown.length === 0 ? (
            <Empty className='rounded-md border bg-card'>
              <EmptyDescription>Nothing here yet.</EmptyDescription>
              <EmptyContent>
                <Button asChild>
                  <Link href='/job'>Browse jobs</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <Accordion type='multiple' className='rounded-md border bg-card'>
              {shown.map((item) => (
                <Application key={item.application.id} item={item} />
              ))}
            </Accordion>
          )}
          <LoadMore query={query} label='Load more' />
        </TabsContent>
      </Tabs>
    </main>
  );
}
