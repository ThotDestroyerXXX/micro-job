import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { MessageCircle, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { job } from "@/db/schema";
import ReasonModal from "./reason-modal";
import type { InferSelectModel } from "drizzle-orm";
import Link from "next/link";
import { CLOSED_LABELS, ClosedReason } from "../../../utils/application-rules";

export default function ApplyCard({
  applicants,
  jobs,
  isApplied,
  isLoggedIn,
  closedReason,
}: Readonly<{
  closedReason: ClosedReason | null;
  applicants: number;
  jobs: InferSelectModel<typeof job>;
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

        <Separator className='my-4' />

        <div className='flex gap-2'>
          <Button variant='outline' size='sm' className='flex-1 bg-transparent'>
            <MessageCircle className='h-4 w-4 mr-2' />
            Message
          </Button>
          <Button variant='outline' size='sm' className='flex-1 bg-transparent'>
            <Phone className='h-4 w-4 mr-2' />
            Call
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
