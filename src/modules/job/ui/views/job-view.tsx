import { Suspense } from "react";
import PageHeader from "@/components/page-header";
import { JobListSkeleton } from "@/components/page-skeletons";
import type { DistanceUnit } from "@/lib/geo";
import type { AvailabilityState } from "../components/filter-content";
import JobListSection from "../sections/job-list-section";

export default function JobView({
  unit,
  availability,
}: Readonly<{ unit: DistanceUnit; availability: AvailabilityState }>) {
  return (
    <main data-wide className='min-h-screen space-y-4 p-4 sm:p-6'>
      <PageHeader title='Find work' />
      <Suspense fallback={<JobListSkeleton />}>
        <JobListSection initialUnit={unit} availability={availability} />
      </Suspense>
    </main>
  );
}
