"use client";
import { useState } from "react";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import PageHeader from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { JOB_CATEGORIES } from "@/db/enums";
import { useTRPC } from "@/trpc/client";
import {
  OWN_SORTS,
  OWN_TABS,
  OwnSort,
  OwnTab,
  shownJobs,
  statusOf,
} from "../../utils/own-jobs";
import OwnJobsTable from "../components/manage-applications/own-jobs-table";

const ANY_CATEGORY = "All categories";

export default function ManageApplicationView() {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.job.getOwnJobs.queryOptions());
  const [tab, setTab] = useState<OwnTab>("all");
  const [words, setWords] = useState("");
  const [category, setCategory] = useState(ANY_CATEGORY);
  const [sort, setSort] = useState<OwnSort>("newest");
  const { jobs } = data;

  const shown = shownJobs(jobs, {
    tab,
    words,
    category: category === ANY_CATEGORY ? null : category,
    sort,
  });
  // Counted by the same rule that labels each row
  const countOf = (id: OwnTab) =>
    id === "all" ? jobs.length : jobs.filter((j) => statusOf(j) === id).length;

  return (
    <main className='mx-auto min-h-screen max-w-6xl space-y-4 p-4 sm:p-6'>
      <PageHeader title='My jobs'>
        <Button asChild>
          <Link href='/job/create'>
            <Plus />
            Post a job
          </Link>
        </Button>
      </PageHeader>

      {jobs.length === 0 ? (
        <Empty className='rounded-md border bg-card'>
          <EmptyDescription>You have not posted a job yet.</EmptyDescription>
          <EmptyContent>
            <Button asChild variant='outline'>
              <Link href='/job/create'>Describe a task</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <Tabs value={tab} onValueChange={(value) => setTab(value as OwnTab)}>
          <TabsList className='h-auto w-full flex-wrap justify-start gap-1 border bg-card p-1'>
            {OWN_TABS.map(({ id, label }) => (
              <TabsTrigger
                key={id}
                value={id}
                className='flex-none data-[state=active]:bg-accent data-[state=active]:shadow-none'
              >
                {label} ({countOf(id)})
              </TabsTrigger>
            ))}
          </TabsList>

          <div className='flex flex-col gap-2 py-2 md:flex-row'>
            <Input
              value={words}
              onChange={(event) => setWords(event.target.value)}
              placeholder='Search your jobs'
              aria-label='Search your jobs'
              className='bg-card md:flex-1'
            />
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger
                aria-label='Category'
                className='w-full bg-card md:w-56'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[ANY_CATEGORY, ...JOB_CATEGORIES].map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sort}
              onValueChange={(value) => setSort(value as OwnSort)}
            >
              <SelectTrigger
                aria-label='Sort by'
                className='w-full bg-card md:w-48'
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align='end'>
                {OWN_SORTS.map(({ id, label }) => (
                  <SelectItem key={id} value={id}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <TabsContent value={tab}>
            {shown.length === 0 ? (
              <Empty className='rounded-md border bg-card'>
                <EmptyDescription>No jobs match.</EmptyDescription>
              </Empty>
            ) : (
              <OwnJobsTable jobs={shown} />
            )}
          </TabsContent>
        </Tabs>
      )}
    </main>
  );
}
