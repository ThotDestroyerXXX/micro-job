import { Card, CardContent } from "@/components/ui/card";
import type { InferSelectModel } from "drizzle-orm";
import type { job } from "@/db/schema";
import { getJobStatus } from "../../../utils/job-status";
import { getCategoryGradient } from "@/lib/job-category-gradients";
import JobHeader from "./job-header";
import JobStatsGrid from "./job-stats-grid";
import JobSkills from "./job-skills";
import JobActionButtons from "./job-action-buttons";
import ExpirationWarning from "./expiration-warning";
import JobActionsDropdown from "./job-actions-dropdown";

interface ManageJobCardProps {
  jobs: InferSelectModel<typeof job> & {
    acceptedCount: number;
    pendingCount: number;
    applicationCount: number;
    workingCount: number;
    historyCount: number;
  };
}

export default function ManageJobCard({ jobs }: Readonly<ManageJobCardProps>) {
  const statusInfo = getJobStatus(
    jobs.expires_at,
    jobs.end_date,
    jobs.acceptedCount,
    jobs.is_active,
    jobs.workingCount
  );

  return (
    <Card className='group hover:shadow-xl h-full transition-all duration-500 border-0 bg-white overflow-hidden p-0'>
      {/* Header with gradient */}
      <div
        className={`h-2 bg-gradient-to-r ${getCategoryGradient(jobs.category ?? "Other").gradient}`}
      />

      <CardContent className='pb-6 flex flex-col h-full'>
        <div className='flex-1'>
          <JobHeader
            title={jobs.title}
            shortDescription={jobs.short_description}
            locationType={jobs.location_type}
            address={jobs.address}
            createdAt={jobs.createdAt}
            statusInfo={statusInfo}
            actions={
              <JobActionsDropdown
                jobId={jobs.id}
                title={jobs.title}
                isActive={jobs.is_active !== false}
                hasWorkers={jobs.historyCount > 0}
                pendingCount={jobs.pendingCount}
              />
            }
          />

          <JobStatsGrid jobs={jobs} />

          <JobSkills skills={jobs.required_skills} />
        </div>

        <div className='mt-auto'>
          <JobActionButtons
            status={statusInfo.status}
            pendingCount={jobs.pendingCount}
            jobId={jobs.id}
          />

          <ExpirationWarning
            expiresAt={jobs.expires_at}
            isActive={statusInfo.status === "active"}
          />
        </div>
      </CardContent>
    </Card>
  );
}
