"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTRPC } from "@/trpc/client";
import { APPEAL_MAX, APPEAL_MIN, appealSchema } from "../config/appeal.config";

type State = "open" | "waiting" | "upheld" | "lifted";

const ANSWERS: Record<Exclude<State, "open">, string> = {
  waiting: "Your appeal was sent. You will get an email with the answer.",
  upheld: "A moderator read your appeal. The suspension stays.",
  lifted: "The suspension has been lifted. You can sign in again.",
};

export default function AppealView({
  token,
  state,
  reason,
}: Readonly<{ token: string; state: State; reason: string }>) {
  const trpc = useTRPC();
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const submit = useMutation(
    trpc.appeal.submit.mutationOptions({
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );
  const shown = submit.isSuccess ? "waiting" : state;

  const send = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = appealSchema.safeParse({ token, message });
    if (!parsed.success) return setProblem(parsed.error.issues[0].message);
    setProblem(null);
    submit.mutate(parsed.data);
  };

  return (
    <div className='mx-auto max-w-xl p-4 sm:p-6'>
      <Card className='border-0 bg-white py-6 shadow-lg'>
        <CardHeader>
          <CardTitle className='text-2xl'>Appeal a suspension</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          <p className='break-words rounded-lg bg-gray-50 p-3 text-sm'>
            Reason given: {reason}
          </p>
          {shown === "open" ? (
            <form onSubmit={send} noValidate className='space-y-3'>
              <Label htmlFor='appeal'>Why should it be lifted?</Label>
              <Textarea
                id='appeal'
                value={message}
                maxLength={APPEAL_MAX}
                rows={6}
                onChange={(event) => setMessage(event.target.value)}
              />
              <p className='text-xs text-gray-500'>
                {APPEAL_MIN} to {APPEAL_MAX} characters. You can send one
                appeal.
              </p>
              {problem && (
                <p role='alert' className='text-sm text-destructive'>
                  {problem}
                </p>
              )}
              <Button type='submit' disabled={submit.isPending}>
                Send Appeal
              </Button>
            </form>
          ) : (
            <p role='status'>{ANSWERS[shown]}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
