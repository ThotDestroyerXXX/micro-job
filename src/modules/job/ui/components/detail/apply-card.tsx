import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { PublicJob } from "@/db/selects";
import ReasonModal from "./reason-modal";
import VerifyEmailButton from "@/modules/profile/ui/components/verify-email-button";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { CLOSED_LABELS, ClosedReason } from "../../../utils/application-rules";

/** What the viewer's own application is called once it is sent. */
const SENT_LABELS: Record<string, string> = {
  applied: "Application Pending",
  accepted: "You Are Accepted",
  completed: "Work Completed",
  rejected: "Not Accepted",
  cancelled: "Work Cancelled",
};

const BIG = "w-full h-12 text-lg font-semibold mb-4";

export default function ApplyCard({
  applicants,
  jobs,
  applicationStatus,
  applicationId,
  isLoggedIn,
  isVerified,
  closedReason,
}: Readonly<{
  isVerified: boolean;
  closedReason: ClosedReason | null;
  applicants: number;
  jobs: PublicJob;
  /** The viewer's own application, if they ever sent one */
  applicationStatus: string | null;
  applicationId: string | null;
  isLoggedIn: boolean;
}>) {
  const withdrawn = applicationStatus === "withdrawn";
  const sent = withdrawn ? null : applicationStatus;

  const action = () => {
    if (sent) {
      return (
        <>
          <Button disabled className={`${BIG} bg-gray-600 mb-2`}>
            {SENT_LABELS[sent] ?? "Already Applied"}
          </Button>
          <Button asChild variant='outline' className='w-full mb-2'>
            <Link href={`/messages/${applicationId}`}>
              <MessageCircle />
              Message
            </Link>
          </Button>
          <Button asChild variant='link' className='w-full mb-4'>
            <Link href='/applications'>Manage in My Applications</Link>
          </Button>
        </>
      );
    }
    if (closedReason) {
      return (
        <Button disabled className={`${BIG} bg-gray-600 cursor-not-allowed`}>
          {CLOSED_LABELS[closedReason]}
        </Button>
      );
    }
    if (!isLoggedIn) {
      return (
        <Button
          asChild
          className={`${BIG} bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg`}
        >
          <Link href='/login'>Log in to apply</Link>
        </Button>
      );
    }
    if (!isVerified) {
      return (
        <VerifyEmailButton label='Verify your email to apply' className={BIG} />
      );
    }
    return (
      <ReasonModal
        jobs={jobs}
        label={withdrawn ? "Apply Again" : "Apply Now"}
      />
    );
  };

  return (
    <Card className='border-0 shadow-lg bg-white py-6'>
      <CardContent>
        <div className='text-center mb-6'>
          <div className='text-3xl font-bold text-green-600 mb-1'>
            $ {jobs.pay_amount ?? "N/A"}
          </div>
          <div className='text-sm text-gray-600'>
            {jobs.pay_type === "Hourly" ? "per hour" : "total budget"}
          </div>
        </div>
        {action()}

        <div className='space-y-3 text-sm'>
          <div className='flex items-center justify-between'>
            <span className='text-gray-600'>Applications</span>
            <span className='font-medium'>{applicants} submitted</span>
          </div>
          <div className='flex items-center justify-between'>
            <span className='text-gray-600'>Workers needed</span>
            <span className='font-medium'>{jobs.workers_needed}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
