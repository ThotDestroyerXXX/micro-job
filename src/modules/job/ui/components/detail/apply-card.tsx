import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { PublicJob } from "@/db/selects";
import ReasonModal from "./reason-modal";
import VerifyEmailButton from "@/modules/profile/ui/components/verify-email-button";
import Link from "next/link";
import { CLOSED_LABELS, ClosedReason } from "../../../utils/application-rules";

export default function ApplyCard({
  applicants,
  jobs,
  isApplied,
  isLoggedIn,
  isVerified,
  closedReason,
}: Readonly<{
  isVerified: boolean;
  closedReason: ClosedReason | null;
  applicants: number;
  jobs: PublicJob;
  isApplied: boolean;
  isLoggedIn: boolean;
}>) {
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
        {closedReason && !isApplied ? (
          <Button
            disabled
            className='w-full h-12 text-lg font-semibold bg-gray-600 cursor-not-allowed mb-4'
          >
            {CLOSED_LABELS[closedReason]}
          </Button>
        ) : !isLoggedIn ? (
          <Button
            asChild
            className='w-full h-12 text-lg font-semibold bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg mb-4'
          >
            <Link href='/login'>Log in to apply</Link>
          </Button>
        ) : isApplied ? (
          <Button
            disabled
            className='w-full h-12 text-lg font-semibold bg-gray-600 cursor-not-allowed mb-4'
          >
            Already Applied
          </Button>
        ) : !isVerified ? (
          <VerifyEmailButton
            label='Verify your email to apply'
            className='w-full h-12 text-lg font-semibold mb-4'
          />
        ) : (
          <ReasonModal jobs={jobs} />
        )}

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
