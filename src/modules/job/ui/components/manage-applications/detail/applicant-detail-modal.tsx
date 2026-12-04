import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Dialog,
  DialogTrigger,
  DialogContent,
} from "@/components/ui/dialog";
import UserAvatar from "@/components/user-avatar";
import { User, Mail, Award, CheckCircle, Check, X, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { InferSelectModel } from "drizzle-orm";
import type { user_availability } from "@/db/schema";
import type { Applicant, SharedApplication } from "@/db/selects";
import Rating from "@/components/rating";
import Link from "next/link";
import ContactButtons from "@/modules/chat/ui/contact-buttons";
import { getExperienceLevel } from "@/lib/utils";
import { describeFit, Fit } from "@/modules/job/utils/availability";
import { useState } from "react";
import { useHandleApplicationStatusChange } from "@/modules/job/hooks/use-job-hook";

export default function ApplicantDetailModal({
  applicant,
  jobApplication,
  fit,
}: Readonly<{
  /** How the job's days compare with the applicant's free days */
  fit: Fit | null;
  applicant: Applicant & {
    availability: Pick<
      InferSelectModel<typeof user_availability>,
      "day_of_week" | "isBusy"
    >[];
  };
  jobApplication: SharedApplication;
}>) {
  const [open, setOpen] = useState(false);
  const { handleStatusChange, isPending } = useHandleApplicationStatusChange();
  const decide = async (decision: "accepted" | "rejected") => {
    await handleStatusChange(jobApplication.id, decision);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant='outline' size='sm' className='bg-transparent flex-1'>
          <Eye className='h-4 w-4 mr-2' />
          View Details
        </Button>
      </DialogTrigger>
      <DialogContent className='max-w-7xl max-h-[90vh] overflow-auto'>
        <DialogHeader>
          <DialogTitle className='text-2xl'>Applicant Details</DialogTitle>
          <DialogDescription>
            Complete profile and application information
          </DialogDescription>
        </DialogHeader>

        <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
          {/* Profile Section */}
          <div className='lg:col-span-2 space-y-6'>
            {/* Basic Info */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-2'>
                  <User className='h-5 w-5' />
                  Profile Information
                </CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                <div className='flex gap-4'>
                  <UserAvatar image={applicant.image} alt={applicant.name} />
                  <div>
                    <h3 className='text-xl font-semibold'>{applicant.name}</h3>
                    <div className='mt-1'>
                      <Rating
                        value={applicant.rating}
                        count={applicant.reviewCount}
                      />
                    </div>
                    <p className='text-gray-600 mt-1 break-all'>
                      {applicant.location}
                    </p>
                  </div>
                </div>
                <p className='text-gray-700 leading-relaxed break-all'>
                  {applicant.bio}
                </p>
                <ContactButtons
                  applicationId={jobApplication.id}
                  contact={null}
                />
                <Link
                  href={`/users/${applicant.id}`}
                  className='inline-block text-sm text-blue-600'
                >
                  View full profile
                </Link>
              </CardContent>
            </Card>

            {/* Cover Letter */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-2'>
                  <Mail className='h-5 w-5' />
                  Cover Letter
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className='text-gray-700 leading-relaxed'>
                  {jobApplication.application_reason ||
                    "No cover letter provided."}
                </p>
              </CardContent>
            </Card>

            {/* Skills */}
            <Card>
              <CardHeader>
                <CardTitle className='flex items-center gap-2'>
                  <Award className='h-5 w-5' />
                  Skills & Expertise
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className='flex flex-wrap gap-2'>
                  {applicant.skills ? (
                    applicant.skills.map((skill, index) => (
                      <Badge
                        key={`${skill.name}-${index}`}
                        variant={"default"}
                        className={`bg-blue-100 text-blue-800 border-blue-200 truncate max-w-full`}
                      >
                        {skill.name}
                      </Badge>
                    ))
                  ) : (
                    <span className='text-gray-500'>No skills listed</span>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className='space-y-6'>
            {/* Quick Stats */}
            <Card className='py-6'>
              <CardHeader>
                <CardTitle>Quick Stats</CardTitle>
              </CardHeader>
              <CardContent className='space-y-4'>
                {applicant.isAcceptingJobs === false && (
                  <Badge className='border-0 bg-amber-100 text-amber-900'>
                    Not taking new work
                  </Badge>
                )}
                <div className='grid grid-cols-2 gap-3 text-sm'>
                  <div className='col-span-2'>
                    <div className='text-gray-600'>This job</div>
                    <div className='font-medium'>{describeFit(fit)}</div>
                  </div>
                  <div>
                    <div className='text-gray-600'>Experience</div>
                    <div className='font-medium'>
                      {getExperienceLevel(applicant.skills ?? [])}
                    </div>
                  </div>
                  <div>
                    <div className='text-gray-600'>Jobs Done</div>
                    <div className='font-medium'>
                      {applicant.completedCount}
                    </div>
                  </div>
                  <div>
                    <div className='text-gray-600'>Cancelled</div>
                    <div className='font-medium'>
                      {applicant.cancelledCount}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Availability */}
            <Card>
              <CardHeader>
                <CardTitle>Availability</CardTitle>
              </CardHeader>
              <CardContent>
                <div className='space-y-2'>
                  {applicant.availability &&
                  applicant.availability.length > 0 ? (
                    applicant.availability.map((availability) => (
                      <div
                        key={`${availability.day_of_week}-${availability.isBusy}`}
                      >
                        {!availability.isBusy && (
                          <div className='flex items-center gap-2 text-sm'>
                            <CheckCircle className='h-4 w-4 text-green-600' />
                            <span>{availability.day_of_week}</span>
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <span className='text-gray-500'>
                      No availability specified
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Decisions are final, so only pending applications offer them */}
            {jobApplication.status === "applied" && (
              <Card>
                <CardContent className='space-y-3'>
                  <Button
                    onClick={() => decide("accepted")}
                    disabled={isPending}
                    className='w-full bg-green-600 hover:bg-green-700'
                    size={"lg"}
                  >
                    <Check className='h-4 w-4 mr-2' />
                    Accept Application
                  </Button>
                  <Button
                    onClick={() => decide("rejected")}
                    disabled={isPending}
                    variant='outline'
                    className='w-full border-red-200 text-red-600 hover:bg-red-50 bg-transparent'
                    size={"lg"}
                  >
                    <X className='h-4 w-4 mr-2' />
                    Reject Application
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
