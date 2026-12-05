"use client";
import { useDeferredValue, useState } from "react";
import Link from "next/link";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { Calendar, DollarSign, MapPin, Send } from "lucide-react";
import LoadMore from "@/components/load-more";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { areaLabel, formatDateShort } from "@/lib/utils";
import ContactButtons from "@/modules/chat/ui/contact-buttons";
import { getApplicationStatusColor } from "@/modules/job/utils/job-status";
import { useTRPC } from "@/trpc/client";
import { APPLICATION_TABS, ApplicationTab } from "../../config/lists";
import EngagementPanel from "../components/engagement-panel";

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
    <div className='min-h-screen max-w-4xl mx-auto p-4 sm:p-6'>
      <h1 className='text-3xl font-bold text-gray-900 mb-2'>My Applications</h1>
      <p className='text-gray-600 mb-6'>The work you asked for and took on.</p>

      <Tabs
        value={tab}
        onValueChange={(next) => setTab(next as ApplicationTab)}
      >
        <TabsList className='grid h-full w-full grid-cols-3 sm:grid-cols-5 bg-white shadow'>
          {APPLICATION_TABS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {label} ({counts[id]})
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent
          value={tab}
          className={`mt-6 space-y-4 transition-opacity ${tab === shownTab ? "" : "opacity-60"}`}
        >
          {shown.length === 0 ? (
            <Card className='p-12 text-center border-0 shadow-lg bg-white items-center'>
              <Send className='h-12 w-12 text-gray-300' />
              <p className='text-gray-600'>Nothing here yet.</p>
              <Button asChild>
                <Link href='/job'>Browse jobs</Link>
              </Button>
            </Card>
          ) : (
            shown.map((item) => {
              const { application, job, employer, engagement, contact } = item;
              const label = getApplicationStatusColor(
                application.status ?? "",
                job.start_date ?? "",
                job.end_date ?? "",
                !!application.completion_requested_at
              );
              return (
                <Card
                  key={application.id}
                  aria-label={job.title ?? "Application"}
                  role='article'
                  className='border-0 shadow-lg bg-white py-5'
                >
                  <CardContent className='space-y-3'>
                    <div className='flex flex-wrap items-start justify-between gap-2'>
                      <div className='min-w-0'>
                        <h2 className='text-lg font-semibold break-words'>
                          <Link
                            href={`/job/${job.id}`}
                            className='hover:underline'
                          >
                            {job.title}
                          </Link>
                        </h2>
                        <p className='text-sm text-gray-600'>
                          by{" "}
                          <Link
                            href={`/users/${employer.id}`}
                            className='hover:underline'
                          >
                            {employer.name}
                          </Link>{" "}
                          · applied{" "}
                          {formatDateShort(application.applied_at ?? "")}
                        </p>
                      </div>
                      <Badge className={`${label.color} border-0 capitalize`}>
                        {label.status}
                      </Badge>
                    </div>
                    <div className='flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600'>
                      <span className='flex items-center gap-1'>
                        <DollarSign className='h-4 w-4' />
                        {job.pay_amount}
                        {job.pay_type === "Hourly" && " / hour"}
                      </span>
                      <span className='flex items-center gap-1'>
                        <Calendar className='h-4 w-4' />
                        {formatDateShort(job.start_date ?? "")} –{" "}
                        {formatDateShort(job.end_date ?? "")}
                      </span>
                      <span className='flex items-center gap-1 min-w-0'>
                        <MapPin className='h-4 w-4 shrink-0' />
                        <span className='break-words'>{areaLabel(job)}</span>
                      </span>
                    </div>
                    <ContactButtons
                      applicationId={application.id}
                      contact={contact}
                    />
                    <EngagementPanel
                      engagement={engagement}
                      payType={job.pay_type}
                      payAmount={Number(job.pay_amount ?? 0)}
                      other={employer.name}
                    />
                    {application.status === "withdrawn" && (
                      <Button asChild size='sm' variant='outline'>
                        <Link href={`/job/${job.id}`}>
                          View job to apply again
                        </Link>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
          <LoadMore query={query} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
