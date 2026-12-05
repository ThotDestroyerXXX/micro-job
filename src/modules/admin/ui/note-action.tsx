"use client";
import { useId, useState } from "react";
import ActionDialog from "@/components/action-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** A moderator's button: it always asks for a reason, which is logged. */
export default function NoteAction({
  label,
  title,
  description,
  destructive = false,
  disabled,
  noteLabel = "Reason (kept in the log)",
  run,
}: Readonly<{
  noteLabel?: string;
  label: string;
  title: string;
  description: string;
  destructive?: boolean;
  disabled: boolean;
  run: (note: string) => Promise<unknown>;
}>) {
  const id = useId();
  const [note, setNote] = useState("");

  return (
    <ActionDialog
      trigger={
        <Button
          size='sm'
          variant='outline'
          className={destructive ? "text-destructive" : undefined}
        >
          {label}
        </Button>
      }
      title={title}
      description={description}
      submitLabel={label}
      destructive={destructive}
      disabled={disabled}
      submit={() => {
        if (note.trim().length < 5) return "Write at least 5 characters";
        return run(note.trim());
      }}
    >
      <div className='space-y-2'>
        <Label htmlFor={id}>{noteLabel}</Label>
        <Textarea
          id={id}
          value={note}
          maxLength={500}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
    </ActionDialog>
  );
}
