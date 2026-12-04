import { JobListSkeleton } from "@/components/page-skeletons";
import { Suspense } from "react";
import type { DistanceUnit } from "@/lib/geo";
import JobHeader from "../sections/job-header-section";
import JobListSection from "../sections/job-list-section";

export default function JobView({ unit }: Readonly<{ unit: DistanceUnit }>) {
  return (
    <div className='min-h-screen max-w-7xl mx-auto relative'>
      <div className='p-4 sm:p-6'>
        <JobHeader />
        <Suspense fallback={<JobListSkeleton />}>
          <JobListSection initialUnit={unit} />
        </Suspense>
      </div>
    </div>
  );
}
