import { JobListSkeleton } from "@/components/page-skeletons";
import { Suspense } from "react";
import type { DistanceUnit } from "@/lib/geo";
import type { AvailabilityState } from "../components/filter-content";
import JobHeader from "../sections/job-header-section";
import JobListSection from "../sections/job-list-section";

export default function JobView({
  unit,
  availability,
}: Readonly<{ unit: DistanceUnit; availability: AvailabilityState }>) {
  return (
    <div className='min-h-screen max-w-7xl mx-auto relative'>
      <div className='p-4 sm:p-6'>
        <JobHeader />
        <Suspense fallback={<JobListSkeleton />}>
          <JobListSection initialUnit={unit} availability={availability} />
        </Suspense>
      </div>
    </div>
  );
}
