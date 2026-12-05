"use client";
import { Button } from "@/components/ui/button";
import { Stars } from "@/components/rating";
import { money } from "@/lib/money";
import { formatDateShort } from "@/lib/utils";
import { useApplicationActions } from "../../hooks/use-application-actions";
import type { Engagement, Review } from "../../utils/engagement";
import {
  DoneDialog,
  ReasonDialog,
  ReviewDialog,
  WithdrawDialog,
} from "./engagement-dialogs";

const worth = ({
  amount,
  hours,
}: {
  amount: number | null;
  hours: number | null;
}) => (hours ? `${money(amount)} for ${hours} hours` : money(amount));

function Written({ by, review }: Readonly<{ by: string; review: Review }>) {
  return (
    <div className='rounded-md border p-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <span className='font-medium'>{by}</span>
        <Stars value={review.rating} />
      </div>
      <p className='mt-1 break-words'>{review.text}</p>
    </div>
  );
}

interface Props {
  engagement: Engagement;
  payType: string | null;
  payAmount: number;
  /** The other side's name */
  other: string;
}

/** How things stand, and whatever is being asked of this side. */
export function EngagementNow({
  engagement,
  payType,
  payAmount,
  other,
}: Readonly<Props>) {
  const actions = useApplicationActions();
  const { applicationId, request, completion, cancellation, reviews } =
    engagement;
  const isWorker = engagement.viewer === "worker";
  const dialog = { applicationId, actions };
  const asked = request && !request.mine;

  return (
    <div className='space-y-3 text-sm empty:hidden'>
      {request && (
        <p className='rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900'>
          {request.mine ? "You" : other} marked the work as done:{" "}
          <strong>{worth(request)}</strong>.{" "}
          {request.mine ? `Waiting for ${other}. ` : "Is that right? "}
          Without an answer it stands on {formatDateShort(request.standsAt)}.
        </p>
      )}
      {engagement.disputeReason && (
        <p className='break-words'>
          Not confirmed as done: {engagement.disputeReason}
        </p>
      )}
      {cancellation && (
        <p className='break-words'>
          {cancellation.byModerator
            ? "A moderator"
            : cancellation.mine
              ? "You"
              : other}{" "}
          cancelled: {cancellation.reason}
        </p>
      )}
      {completion && (
        <div className='flex flex-wrap items-center gap-3'>
          <p>
            Completed {formatDateShort(completion.at ?? "")} ·{" "}
            <strong>{worth(completion)}</strong>
            {completion.paymentReceived &&
              (isWorker ? " · Payment received" : ` · ${other} was paid`)}
          </p>
          {isWorker && (
            <Button
              size='sm'
              variant={completion.paymentReceived ? "ghost" : "outline"}
              disabled={actions.isBusy}
              onClick={() =>
                actions.payment.mutate({
                  applicationId,
                  received: !completion.paymentReceived,
                })
              }
            >
              {completion.paymentReceived ? "Undo" : "Mark payment received"}
            </Button>
          )}
        </div>
      )}
      {reviews?.theirsHidden && (
        <p>{other} has reviewed you. Write yours to read it.</p>
      )}
      {reviews?.canWrite && (
        <div className='flex flex-wrap items-center gap-3'>
          <ReviewDialog {...dialog} other={other} />
          <span className='text-muted-foreground'>
            Reviewing closes {formatDateShort(reviews.closesAt)}
          </span>
        </div>
      )}
      {(asked || engagement.canRequest) && (
        <div className='flex flex-wrap gap-2'>
          {asked && (
            <>
              <Button
                size='sm'
                disabled={actions.isBusy}
                onClick={() => actions.confirm.mutate({ applicationId })}
              >
                Confirm done
              </Button>
              <ReasonDialog {...dialog} kind='dispute' other={other} />
            </>
          )}
          {engagement.canRequest && (
            <DoneDialog {...dialog} payType={payType} payAmount={payAmount} />
          )}
        </div>
      )}
    </div>
  );
}

/** What was written, what comes later, and the ways out. */
export function EngagementRest({
  engagement,
  other,
}: Readonly<Pick<Props, "engagement" | "other">>) {
  const actions = useApplicationActions();
  const { applicationId, reviews } = engagement;
  const dialog = { applicationId, actions };

  return (
    <div className='space-y-3 text-sm empty:hidden'>
      {engagement.status === "accepted" && !engagement.started && (
        <p className='text-muted-foreground'>
          The work can be marked as done from its start date.
        </p>
      )}
      {reviews?.mine && <Written by='Your review' review={reviews.mine} />}
      {reviews?.mineRemoved && (
        <p className='text-muted-foreground'>
          Your review was removed by a moderator.
        </p>
      )}
      {reviews?.theirs && (
        <Written by={`${other}'s review`} review={reviews.theirs} />
      )}
      {reviews?.mine && !reviews.theirs && !reviews.theirsHidden && (
        <p className='text-muted-foreground'>
          {new Date() < reviews.closesAt
            ? `Yours stays hidden until ${other} writes one, or ${formatDateShort(reviews.closesAt)}.`
            : `${other} did not write a review.`}
        </p>
      )}
      {(engagement.canCancel || engagement.canWithdraw) && (
        <div className='flex flex-wrap gap-2'>
          {engagement.canCancel && (
            <ReasonDialog {...dialog} kind='cancel' other={other} />
          )}
          {engagement.canWithdraw && <WithdrawDialog {...dialog} />}
        </div>
      )}
    </div>
  );
}

/**
 * Where an application stands for one side, and everything that side can do.
 * Used on the employer's applicant page.
 */
export default function EngagementPanel(props: Readonly<Props>) {
  return (
    <div className='flex flex-col gap-3 empty:hidden'>
      <EngagementNow {...props} />
      <EngagementRest {...props} />
    </div>
  );
}
