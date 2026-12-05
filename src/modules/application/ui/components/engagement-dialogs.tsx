"use client";
import { useId, useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  completionSchema,
  reasonSchema,
  reviewSchema,
} from "../../config/application.config";
import { useApplicationActions } from "../../hooks/use-application-actions";
import { completionAmount } from "../../utils/engagement";
import ActionDialog from "@/components/action-dialog";
import { money } from "@/lib/money";

type Actions = ReturnType<typeof useApplicationActions>;

interface Props {
  applicationId: string;
  actions: Actions;
}

/** For cancelling, and for saying work is not done: both need a reason. */
export function ReasonDialog({
  applicationId,
  actions,
  kind,
  other,
}: Readonly<Props & { kind: "cancel" | "dispute"; other: string }>) {
  const id = useId();
  const [reason, setReason] = useState("");
  const isCancel = kind === "cancel";
  const mutation = isCancel ? actions.cancel : actions.dispute;

  return (
    <ActionDialog
      trigger={
        <Button size='sm' variant='outline' className='text-destructive'>
          {isCancel ? "Cancel work" : "Not done"}
        </Button>
      }
      title={isCancel ? "Cancel this work?" : "The work is not done?"}
      description={
        isCancel
          ? `This cannot be undone. It counts on your record, ${other} sees your reason, and the worker cannot apply to this job again.`
          : `${other} sees your reason. The request is cleared and either of you can mark the work as done later.`
      }
      submitLabel={isCancel ? "Cancel work" : "Send"}
      destructive={isCancel}
      disabled={actions.isBusy}
      submit={() => {
        const parsed = reasonSchema.safeParse(reason);
        if (!parsed.success) return parsed.error.issues[0].message;
        return mutation.mutateAsync({ applicationId, reason: parsed.data });
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor={id}>Reason</Label>
        <Textarea
          id={id}
          value={reason}
          maxLength={500}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
    </ActionDialog>
  );
}

export function DoneDialog({
  applicationId,
  actions,
  payType,
  payAmount,
}: Readonly<Props & { payType: string | null; payAmount: number }>) {
  const id = useId();
  const hourly = payType === "Hourly";
  const [value, setValue] = useState(hourly ? "" : String(payAmount));
  const typed = value.trim() === "" ? undefined : Number(value);
  const input = hourly ? { hours: typed } : { amount: typed };
  const worth = completionAmount(payType, payAmount, input);

  return (
    <ActionDialog
      trigger={<Button size='sm'>Mark as done</Button>}
      title='Mark the work as done'
      description='The other side is asked to confirm. Without an answer it takes effect 7 days after the request or the end date, whichever is later.'
      submitLabel='Send for confirmation'
      disabled={actions.isBusy}
      submit={() => {
        if (typed === undefined) {
          return hourly
            ? "Enter the number of hours worked"
            : "Enter the amount";
        }
        const parsed = completionSchema.safeParse(input);
        if (!parsed.success) {
          return hourly
            ? "Enter between 0 and 1000 hours"
            : "Enter a valid amount";
        }
        return actions.request.mutateAsync({ applicationId, ...parsed.data });
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor={id}>{hourly ? "Hours worked" : "Amount ($)"}</Label>
        <Input
          id={id}
          type='number'
          inputMode='decimal'
          min='0'
          step={hourly ? "0.25" : "0.01"}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        {hourly && (
          <p className='text-sm text-muted-foreground'>
            At {money(payAmount)} an hour:{" "}
            <strong>{"amount" in worth ? money(worth.amount) : "—"}</strong>
          </p>
        )}
      </div>
    </ActionDialog>
  );
}

export function ReviewDialog({
  applicationId,
  actions,
  other,
}: Readonly<Props & { other: string }>) {
  const id = useId();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");

  return (
    <ActionDialog
      trigger={<Button size='sm'>Leave a review</Button>}
      title={`Review ${other}`}
      description='It stays hidden until you have both written one, or reviewing closes. It cannot be changed.'
      submitLabel='Submit review'
      disabled={actions.isBusy}
      submit={() => {
        const parsed = reviewSchema.safeParse({ rating, text });
        if (!parsed.success) return parsed.error.issues[0].message;
        return actions.review.mutateAsync({ applicationId, ...parsed.data });
      }}
    >
      <fieldset>
        <legend className='text-sm font-medium mb-1'>Rating</legend>
        <div className='flex gap-1'>
          {[1, 2, 3, 4, 5].map((stars) => (
            <label
              key={stars}
              className='relative cursor-pointer rounded p-1 focus-within:ring-2'
            >
              <input
                type='radio'
                name={`${id}-rating`}
                className='sr-only'
                checked={rating === stars}
                onChange={() => setRating(stars)}
                aria-label={`${stars} star${stars === 1 ? "" : "s"}`}
              />
              <Star
                aria-hidden
                className={`h-7 w-7 ${stars <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40"}`}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <div className='space-y-2'>
        <Label htmlFor={id}>Your review</Label>
        <Textarea
          id={id}
          value={text}
          maxLength={1000}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
    </ActionDialog>
  );
}

export function WithdrawDialog({ applicationId, actions }: Readonly<Props>) {
  return (
    <ActionDialog
      trigger={
        <Button size='sm' variant='outline'>
          Withdraw
        </Button>
      }
      title='Withdraw your application?'
      description='You can apply again while the job is open.'
      submitLabel='Withdraw application'
      destructive
      disabled={actions.isBusy}
      submit={() => actions.withdraw.mutateAsync({ applicationId })}
    />
  );
}
