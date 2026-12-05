"use client";
import Link from "next/link";
import { CalendarCheck, MessageCircle, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/money";
import { cn } from "@/lib/utils";
import VerifyEmailButton from "@/modules/profile/ui/components/verify-email-button";
import { CLOSED_LABELS } from "../../../utils/application-rules";
import { Fit, fitCount } from "../../../utils/availability";
import ApplyDialog from "./apply-dialog";
import type { JobPageData } from "./types";

/** What the viewer's own application is called once it is sent. */
const SENT_LABELS: Record<string, string> = {
  applied: "Application pending",
  accepted: "You are accepted",
  completed: "Work completed",
  rejected: "Not accepted",
  cancelled: "Work cancelled",
};

interface Viewer {
  isOwner: boolean;
  isLoggedIn: boolean;
  isVerified: boolean;
}

/** A button that only says how things stand, still easy to read. */
const STATUS = "border bg-muted text-foreground disabled:opacity-100";

/** The application the viewer has standing, if any. */
const standing = (data: JobPageData) =>
  data.applicationStatus === "withdrawn" ? null : data.applicationStatus;

function Actions({
  data,
  isOwner,
  isLoggedIn,
  isVerified,
}: Readonly<{ data: JobPageData } & Viewer>) {
  const { job } = data;
  if (isOwner) {
    return (
      <>
        <Button asChild size='lg'>
          <Link href={`/job/manage-applications/${job.id}`}>
            Applicants ({data.applicationCount})
          </Link>
        </Button>
        <Button asChild size='lg' variant='outline'>
          <Link href={`/job/${job.id}/edit`}>
            <Pencil />
            <span className='max-sm:sr-only'>Edit job</span>
          </Link>
        </Button>
      </>
    );
  }

  const sent = standing(data);
  if (sent) {
    return (
      <>
        <Button size='lg' variant='secondary' className={STATUS} disabled>
          {SENT_LABELS[sent] ?? "Already applied"}
        </Button>
        <Button asChild size='lg' variant='outline'>
          <Link href={`/messages/${data.applicationId}`}>
            <MessageCircle />
            <span className='max-sm:sr-only'>Message</span>
          </Link>
        </Button>
      </>
    );
  }
  if (data.closedReason) {
    return (
      <Button size='lg' variant='secondary' className={STATUS} disabled>
        {CLOSED_LABELS[data.closedReason]}
      </Button>
    );
  }
  if (!isLoggedIn) {
    return (
      <Button asChild size='lg'>
        <Link href='/login'>Log in to apply</Link>
      </Button>
    );
  }
  if (!isVerified) {
    return (
      <VerifyEmailButton label='Verify your email to apply' className='h-10' />
    );
  }
  return (
    <ApplyDialog
      job={job}
      label={
        data.applicationStatus === "withdrawn" ? "Apply again" : "Apply now"
      }
      acceptingJobs={data.viewer?.acceptingJobs !== false}
    />
  );
}

function AvailabilityNote({
  hasAvailability,
  fit,
}: Readonly<{ hasAvailability: boolean; fit: Fit | null }>) {
  if (!hasAvailability) {
    return (
      <p className='text-muted-foreground'>
        <Link href='/profile#availability' className='text-primary underline'>
          Set your free days
        </Link>{" "}
        to see whether this job fits them.
      </p>
    );
  }
  if (!fit) return null;
  return (
    <p
      className={cn(
        "flex items-center gap-2 font-medium",
        fit.fits ? "text-primary" : "text-amber-800"
      )}
    >
      <CalendarCheck className='size-4 shrink-0' />
      {fit.fits ? "Fits your free days" : `You are free ${fitCount(fit)}`}
    </p>
  );
}

/** What the owner should know about who can see and apply. */
function OwnerNote({ data }: Readonly<{ data: JobPageData }>) {
  return (
    <>
      <p>
        {data.job.is_visible === false
          ? "Private: not shown in search."
          : "Public: shown in search."}
      </p>
      {data.closedReason && (
        <p className='text-muted-foreground'>
          Taking no new applications: {CLOSED_LABELS[data.closedReason]}.
        </p>
      )}
    </>
  );
}

/**
 * Pay, and what the viewer can do about it. On narrow screens that part stays
 * fixed at the bottom of the window, above the phone's navigation.
 */
export default function ActionPanel(
  props: Readonly<{ data: JobPageData } & Viewer>
) {
  const { data, isOwner } = props;
  const hourly = data.job.pay_type === "Hourly";

  return (
    <div className='rounded-md border bg-card'>
      <div
        data-action-bar
        className='flex flex-col gap-3 p-4 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:flex-row max-lg:items-center max-lg:border-t max-lg:bg-white max-lg:p-3 max-sm:bottom-[calc(3.5rem+env(safe-area-inset-bottom))]'
      >
        <p className='shrink-0'>
          <span className='block text-2xl font-semibold tabular-nums max-lg:text-lg'>
            {money(data.job.pay_amount)}
          </span>
          <span className='block text-xs text-muted-foreground'>
            {hourly ? "per hour" : (data.job.pay_type ?? "").toLowerCase()}
          </span>
        </p>
        <div className='flex min-w-0 flex-col gap-2 max-lg:flex-1 max-lg:flex-row max-lg:justify-end'>
          <Actions {...props} />
        </div>
      </div>

      <div className='space-y-3 p-4 text-sm lg:border-t'>
        {isOwner ? (
          <OwnerNote data={data} />
        ) : (
          <>
            {data.viewer && <AvailabilityNote {...data.viewer} />}
            {standing(data) && (
              <p>
                <Link href='/applications' className='text-primary underline'>
                  Manage in my applications
                </Link>
              </p>
            )}
            <p className='text-muted-foreground'>
              Meet somewhere public the first time, and agree on pay and how it
              is paid before you start. Report anything that seems wrong with the
              flag button.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
