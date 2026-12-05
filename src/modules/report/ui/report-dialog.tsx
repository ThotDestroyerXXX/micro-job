"use client";
import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import ActionDialog from "@/components/action-dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_REASONS, ReportReason, ReportTarget } from "@/db/enums";
import { useTRPC } from "@/trpc/client";
import { reportSchema } from "../config/report.config";

/** Tells the moderators about a job, a person or a message. */
export default function ReportDialog({
  targetType,
  targetId,
  trigger,
}: Readonly<{
  targetType: ReportTarget;
  targetId: string;
  trigger: React.ReactNode;
}>) {
  const id = useId();
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const trpc = useTRPC();
  const create = useMutation(
    trpc.report.create.mutationOptions({
      onSuccess: ({ message }) => {
        toast.success(message);
        setReason("");
        setDetails("");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );

  return (
    <ActionDialog
      trigger={trigger}
      title={`Report this ${targetType === "user" ? "member" : targetType}`}
      description={
        targetType === "message"
          ? "A moderator reads this message and a few around it."
          : "A moderator will look at it. The other person is not told who reported."
      }
      submitLabel='Send report'
      disabled={create.isPending}
      submit={() => {
        const parsed = reportSchema.safeParse({
          targetType,
          targetId,
          reason: reason as ReportReason,
          details,
        });
        if (!parsed.success) return parsed.error.issues[0].message;
        return create.mutateAsync(parsed.data);
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor={`${id}-reason`}>Reason</Label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger id={`${id}-reason`} className='w-full'>
            <SelectValue placeholder='Choose a reason' />
          </SelectTrigger>
          <SelectContent>
            {REPORT_REASONS.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className='space-y-2'>
        <Label htmlFor={`${id}-details`}>What happened?</Label>
        <Textarea
          id={`${id}-details`}
          value={details}
          maxLength={1000}
          onChange={(event) => setDetails(event.target.value)}
        />
      </div>
    </ActionDialog>
  );
}
