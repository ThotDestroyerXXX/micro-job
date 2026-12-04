"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTRPC } from "@/trpc/client";
import {
  confirmEmailChangeSchema,
  requestEmailChangeSchema,
} from "../config/account.config";

const EMPTY = { newEmail: "", password: "", code: "" };

/** Two steps: prove the password, then prove the new address. */
export default function ChangeEmail() {
  const trpc = useTRPC();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"address" | "code">("address");
  const [values, setValues] = useState(EMPTY);
  const [problem, setProblem] = useState<string | null>(null);
  const onError = (error: { message: string }) => setProblem(error.message);

  const request = useMutation(
    trpc.account.requestEmailChange.mutationOptions({
      onSuccess: ({ message }) => {
        toast.success(message);
        setStep("code");
      },
      onError,
    })
  );
  const confirm = useMutation(
    trpc.account.confirmEmailChange.mutationOptions({
      onSuccess: ({ message }) => {
        toast.success(message);
        setOpen(false);
        router.refresh();
      },
      onError,
    })
  );

  const field = (name: keyof typeof EMPTY) => ({
    value: values[name],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setProblem(null);
    if (step === "address") {
      const parsed = requestEmailChangeSchema.safeParse(values);
      if (!parsed.success) return setProblem(parsed.error.issues[0].message);
      return request.mutate(parsed.data);
    }
    const parsed = confirmEmailChangeSchema.safeParse(values);
    if (!parsed.success) return setProblem(parsed.error.issues[0].message);
    confirm.mutate(parsed.data);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Nothing typed stays behind, the password above all
        setStep("address");
        setValues(EMPTY);
        setProblem(null);
      }}
    >
      <DialogTrigger asChild>
        <Button variant='outline' size='sm' className='text-xs bg-transparent'>
          Change Email
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change your email address</DialogTitle>
          <DialogDescription>
            {step === "address"
              ? "We send a code to the new address."
              : `Enter the code sent to ${values.newEmail}. If nothing arrives, that address may already have an account.`}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className='space-y-4'>
          {step === "address" ? (
            <>
              <div className='space-y-2'>
                <Label htmlFor='new-email'>New email address</Label>
                <Input
                  id='new-email'
                  type='email'
                  autoComplete='email'
                  {...field("newEmail")}
                />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='email-password'>Your password</Label>
                <Input
                  id='email-password'
                  type='password'
                  autoComplete='current-password'
                  {...field("password")}
                />
              </div>
            </>
          ) : (
            <div className='space-y-2'>
              <Label htmlFor='email-code'>Code</Label>
              <Input
                id='email-code'
                inputMode='numeric'
                autoComplete='one-time-code'
                maxLength={10}
                {...field("code")}
              />
            </div>
          )}
          {problem && (
            <p role='alert' className='text-sm text-destructive'>
              {problem}
            </p>
          )}
          <div className='flex justify-end gap-3'>
            {step === "code" && (
              <Button
                type='button'
                variant='outline'
                onClick={() => {
                  setStep("address");
                  setProblem(null);
                }}
              >
                Back
              </Button>
            )}
            <Button
              type='submit'
              disabled={request.isPending || confirm.isPending}
            >
              {step === "address" ? "Send Code" : "Change Email"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
