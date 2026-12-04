"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useTRPC } from "@/trpc/client";
import JobCard from "../components/job-card";
import { CLOSED_LABELS } from "../../utils/application-rules";

export default function SavedJobsView() {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.job.getSaved.queryOptions());

  return (
    <div className='min-h-screen max-w-7xl mx-auto p-4 sm:p-6'>
      <h1 className='text-3xl font-bold text-gray-900 mb-2'>Saved Jobs</h1>
      <p className='text-gray-600 mb-8'>Jobs you marked with a heart.</p>

      {data.length === 0 ? (
        <Card className='p-12 text-center border-0 shadow-lg bg-white items-center'>
          <Heart className='h-12 w-12 text-gray-300' />
          <p className='text-gray-600'>You have not saved any jobs yet.</p>
          <Button asChild>
            <Link href='/job'>Browse jobs</Link>
          </Button>
        </Card>
      ) : (
        <div className='grid grid-cols-1 xl:grid-cols-2 gap-8'>
          {data.map((item) => (
            <Link
              key={item.job.id}
              href={`/job/${item.job.id}`}
              className='relative block'
            >
              {item.closedReason && (
                <Badge className='absolute -top-2 left-4 z-10 bg-gray-700 text-white'>
                  {CLOSED_LABELS[item.closedReason]}
                </Badge>
              )}
              <JobCard
                job={item.job}
                userJob={item.user}
                viewMode='grid'
                isSaved={item.isSaved}
              />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
