import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import ContactButtons from "@/modules/chat/ui/contact-buttons";
import type { Contact } from "@/modules/chat/config/chat.config";
import {
  User,
  Briefcase,
  MapPin,
  GraduationCap,
  Calendar,
  Check,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { InferSelectModel } from "drizzle-orm";
import type { user_availability } from "@/db/schema";
import type { Applicant, SharedApplication } from "@/db/selects";
import Rating from "@/components/rating";
import type { Engagement } from "@/modules/application/utils/engagement";
import EngagementPanel from "@/modules/application/ui/components/engagement-panel";
import UserAvatar from "@/components/user-avatar";
import { getApplicationStatusColor } from "@/modules/job/utils/job-status";
import { formatDateShort, getExperienceLevel } from "@/lib/utils";
import ApplicantDetailModal from "./applicant-detail-modal";
import type { Day } from "@/db/enums";
import { CalendarCheck } from "lucide-react";
import {
  availabilityFit,
  describeFit,
  jobDays,
} from "@/modules/job/utils/availability";
import { useHandleApplicationStatusChange } from "@/modules/job/hooks/use-job-hook";

export default function ApplicantCard({
  applicant,
  jobApplication,
  engagement,
  contact,
  job,
}: Readonly<{
  contact: Contact | null;
  engagement: Engagement;
  job: {
    job_type: string | null;
    schedule: { day: Day }[] | null;
    start_date: string | null;
    end_date: string | null;
    pay_type: string | null;
    pay_amount: string | null;
  };
  applicant: Applicant & {
    availability: Pick<
      InferSelectModel<typeof user_availability>,
      "day_of_week" | "isBusy"
    >[];
  };
  jobApplication: SharedApplication;
}>) {
  const { handleStatusChange, isPending } = useHandleApplicationStatusChange();
  const label = getApplicationStatusColor(
    jobApplication.status ?? "",
    job.start_date ?? "",
    job.end_date ?? "",
    !!jobApplication.completion_requested_at
  );
  const fit = availabilityFit(jobDays(job), applicant.availability);
  return (
    <Card className='hover:shadow-lg transition-all duration-300 border-0 bg-white w-full'>
      <CardContent>
        <div className='flex flex-col gap-4'>
          {/* Main Content */}
          <div className='min-w-0 w-full'>
            <div className='flex items-start gap-4'>
              {/* Avatar */}
              <UserAvatar image={applicant.image} alt={applicant.name} />
              <div className='min-w-0 flex-1'>
                <div className='flex items-center gap-3 mb-1'>
                  <h3 className='text-xl font-semibold text-gray-900 truncate'>
                    {applicant.name}
                  </h3>
                  <Badge className={`${label.color} border-0 shrink-0`}>
                    {label.status}
                  </Badge>
                </div>
                <div className='flex items-center gap-4 text-sm text-gray-600 mb-2 min-w-0'>
                  <div className='shrink-0'>
                    <Rating
                      value={applicant.rating}
                      count={applicant.reviewCount}
                    />
                  </div>
                  <div className='flex items-center gap-1 min-w-0'>
                    <MapPin className='h-4 w-4 shrink-0' />
                    <span className='truncate'>
                      {applicant.location ?? "Not Specified"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className='w-full'>
              <p className='text-gray-700 mb-3 line-clamp-2 break-all'>
                {applicant.bio ?? "No bio provided."}
              </p>
            </div>
            {/* Skills Match */}
            <div className='mb-4'>
              <div className='flex flex-wrap gap-2'>
                {applicant.skills ? (
                  applicant.skills.slice(0, 3).map((skill) => (
                    <Badge
                      key={`${skill.name}-${skill.years}`}
                      variant={"default"}
                      className={`text-xs ${"bg-blue-100 text-blue-800 border-blue-200"} max-w-32 truncate`}
                    >
                      {skill.name}
                    </Badge>
                  ))
                ) : (
                  <span className='text-gray-500'>No skills listed</span>
                )}
              </div>
            </div>

            {/* Stats Row */}
            <div className='flex flex-wrap items-center gap-x-6 gap-y-2 mb-4 text-sm'>
              <div
                className={`flex items-center gap-1 ${
                  fit?.fits ? "text-green-700" : "text-gray-600"
                }`}
              >
                <CalendarCheck className='h-4 w-4' />
                <span>{describeFit(fit)}</span>
              </div>
              {applicant.isAcceptingJobs === false && (
                <Badge className='border-0 bg-amber-100 text-amber-900'>
                  Not taking new work
                </Badge>
              )}
              <div className='flex items-center gap-1 text-gray-600'>
                <Briefcase className='h-4 w-4' />
                <span>
                  {applicant.completedCount} completed
                  {applicant.cancelledCount > 0 &&
                    ` · ${applicant.cancelledCount} cancelled`}
                </span>
              </div>
              <div className='flex items-center gap-1 text-gray-600'>
                <GraduationCap className='h-4 w-4' />
                <span>{getExperienceLevel(applicant.skills ?? [])}</span>
              </div>
              <div className='flex items-center gap-1 text-gray-600'>
                <Calendar className='h-4 w-4' />
                <span>
                  Applied {formatDateShort(jobApplication.created_at ?? "")}
                </span>
              </div>
            </div>

            {(engagement.status === "accepted" ||
              engagement.status === "completed" ||
              engagement.status === "cancelled") && (
              <div className='mb-4'>
                <EngagementPanel
                  engagement={engagement}
                  payType={job.pay_type}
                  payAmount={Number(job.pay_amount ?? 0)}
                  other={applicant.name}
                />
              </div>
            )}

            <div className='mb-4 flex flex-wrap gap-2'>
              <ContactButtons
                applicationId={jobApplication.id}
                contact={contact}
              />
              <Button asChild size='sm' variant='outline'>
                <Link href={`/users/${applicant.id}`}>
                  <User />
                  View Profile
                </Link>
              </Button>
            </div>

            {/* Action Buttons */}
            <div className='flex items-center gap-3 flex-wrap'>
              {/* Decisions are final, so only pending applications offer them */}
              {jobApplication.status === "applied" && (
                <>
                  <Button
                    onClick={() =>
                      handleStatusChange(jobApplication.id, "accepted")
                    }
                    disabled={isPending}
                    className='bg-green-600 hover:bg-green-700 text-white flex-1'
                    size='sm'
                  >
                    <Check className='h-4 w-4 mr-2' />
                    Accept
                  </Button>
                  <Button
                    onClick={() =>
                      handleStatusChange(jobApplication.id, "rejected")
                    }
                    disabled={isPending}
                    variant='outline'
                    className='border-red-200 text-red-600 hover:bg-red-50 bg-transparent flex-1'
                    size='sm'
                  >
                    <X className='h-4 w-4 mr-2' />
                    Reject
                  </Button>
                </>
              )}

              <ApplicantDetailModal
                applicant={applicant}
                jobApplication={jobApplication}
                fit={fit}
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
