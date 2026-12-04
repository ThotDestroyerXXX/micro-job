"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * A button that asks before acting. `submit` returns a problem to show, or a
 * promise; the dialog closes once that promise succeeds.
 */
export default function ActionDialog({
  trigger,
  title,
  description,
  submitLabel,
  destructive = false,
  disabled,
  submit,
  children,
}: Readonly<{
  trigger: React.ReactNode;
  title: string;
  description: string;
  submitLabel: string;
  destructive?: boolean;
  disabled: boolean;
  submit: () => string | Promise<unknown>;
  children?: React.ReactNode;
}>) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    // Dialogs sit inside other forms and cards
    event.stopPropagation();
    const result = submit();
    if (typeof result === "string") return setProblem(result);
    setProblem(null);
    try {
      await result;
      setOpen(false);
    } catch (error) {
      // The hook has already shown the message; the dialog stays open
      console.error(error);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setProblem(null);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className='max-h-[90vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} noValidate className='space-y-4'>
          {children}
          {problem && (
            <p role='alert' className='text-sm text-destructive'>
              {problem}
            </p>
          )}
          <div className='flex justify-end gap-3'>
            <Button
              type='button'
              variant='outline'
              onClick={() => setOpen(false)}
            >
              Back
            </Button>
            <Button
              type='submit'
              variant={destructive ? "destructive" : "default"}
              disabled={disabled}
            >
              {submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
