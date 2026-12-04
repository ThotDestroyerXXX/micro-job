import { Button } from "@/components/ui/button";
import { Users, Eye, Edit } from "lucide-react";
import Link from "next/link";
import { JobStatus } from "../../../utils/job-status";

export default function JobActionButtons({
  status,
  pendingCount,
  jobId,
}: Readonly<{ status: JobStatus; pendingCount: number; jobId: string }>) {
  const waiting = status !== "completed" && pendingCount > 0;

  return (
    <div className='flex items-center gap-3'>
      <Button
        asChild
        variant={waiting ? "default" : "outline"}
        className={
          waiting
            ? "flex-1 bg-blue-600 hover:bg-blue-700"
            : "flex-1 bg-transparent"
        }
      >
        <Link href={`/job/manage-applications/${jobId}`}>
          {waiting ? (
            <>
              <Users className='h-4 w-4 mr-2' />
              View {pendingCount} Applicant{pendingCount !== 1 ? "s" : ""}
            </>
          ) : (
            <>
              <Eye className='h-4 w-4 mr-2' />
              View Details
            </>
          )}
        </Link>
      </Button>
      <Button asChild variant='outline' size='sm' className='bg-transparent'>
        <Link href={`/job/${jobId}/edit`} aria-label='Edit job'>
          <Edit className='h-4 w-4' />
        </Link>
      </Button>
    </div>
  );
}
