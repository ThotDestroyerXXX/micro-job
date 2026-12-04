"use client";
import { Button } from "@/components/ui/button";
import { Stars } from "@/components/rating";
import { formatDateShort } from "@/lib/utils";
import { useApplicationActions } from "../../hooks/use-application-actions";
import type { Engagement, Review } from "../../utils/engagement";
import {
  DoneDialog,
  ReasonDialog,
  ReviewDialog,
  WithdrawDialog,
} from "./engagement-dialogs";

const money = (amount: number | null) => `$${(amount ?? 0).toFixed(2)}`;
const worth = ({
  amount,
  hours,
}: {
  amount: number | null;
  hours: number | null;
}) => (hours ? `${money(amount)} for ${hours} hours` : money(amount));

function Written({ by, review }: Readonly<{ by: string; review: Review }>) {
  return (
    <div className='rounded-lg bg-gray-50 p-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <span className='font-medium'>{by}</span>
        <Stars value={review.rating} />
      </div>
      <p className='mt-1 text-gray-700 break-words'>{review.text}</p>
    </div>
  );
}

/**
 * Where an application stands for one side, and what that side can do next.
 * Used on the worker's applications and on the employer's applicant list.
 */
export default function EngagementPanel({
  engagement,
  payType,
  payAmount,
  other,
}: Readonly<{
  engagement: Engagement;
  payType: string | null;
  payAmount: number;
  /** The other side's name */
  other: string;
}>) {
  const actions = useApplicationActions();
  const { applicationId, request, completion, cancellation, reviews } =
    engagement;
  const isWorker = engagement.viewer === "worker";
  const dialog = { applicationId, actions };

  return (
    <div className='space-y-3 text-sm'>
      {request && (
        <p className='rounded-lg border border-orange-200 bg-orange-50 p-3 text-orange-900'>
          {request.mine ? "You" : other} marked the work as done:{" "}
          <strong>{worth(request)}</strong>.{" "}
          {request.mine ? `Waiting for ${other}. ` : "Is that right? "}
          Without an answer it stands on {formatDateShort(request.standsAt)}.
        </p>
      )}
      {engagement.disputeReason && (
        <p className='text-gray-700 break-words'>
          Not confirmed as done: {engagement.disputeReason}
        </p>
      )}
      {engagement.status === "accepted" && !engagement.started && (
        <p className='text-gray-600'>
          The work can be marked as done from its start date.
        </p>
      )}
      {cancellation && (
        <p className='text-gray-700 break-words'>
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
          <p className='text-gray-700'>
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
              {completion.paymentReceived ? "Undo" : "Mark Payment Received"}
            </Button>
          )}
        </div>
      )}

      {reviews && (
        <div className='space-y-2'>
          {reviews.mine && <Written by='Your review' review={reviews.mine} />}
          {reviews.mineRemoved && (
            <p className='text-gray-600'>
              Your review was removed by a moderator.
            </p>
          )}
          {reviews.theirs && (
            <Written by={`${other}'s review`} review={reviews.theirs} />
          )}
          {reviews.theirsHidden && (
            <p className='text-gray-600'>
              {other} has reviewed you. Write yours to read it.
            </p>
          )}
          {reviews.canWrite && (
            <div className='flex flex-wrap items-center gap-3'>
              <ReviewDialog {...dialog} other={other} />
              <span className='text-gray-500'>
                Reviewing closes {formatDateShort(reviews.closesAt)}
              </span>
            </div>
          )}
          {reviews.mine && !reviews.theirs && !reviews.theirsHidden && (
            <p className='text-gray-500'>
              {new Date() < reviews.closesAt
                ? `Yours stays hidden until ${other} writes one, or ${formatDateShort(reviews.closesAt)}.`
                : `${other} did not write a review.`}
            </p>
          )}
        </div>
      )}

      <div className='flex flex-wrap gap-2 empty:hidden'>
        {request && !request.mine && (
          <>
            <Button
              size='sm'
              className='bg-green-600 hover:bg-green-700'
              disabled={actions.isBusy}
              onClick={() => actions.confirm.mutate({ applicationId })}
            >
              Confirm Done
            </Button>
            <ReasonDialog {...dialog} kind='dispute' other={other} />
          </>
        )}
        {engagement.canRequest && (
          <DoneDialog {...dialog} payType={payType} payAmount={payAmount} />
        )}
        {engagement.canCancel && (
          <ReasonDialog {...dialog} kind='cancel' other={other} />
        )}
        {engagement.canWithdraw && <WithdrawDialog {...dialog} />}
      </div>
    </div>
  );
}
