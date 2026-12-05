"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import type { PublicJob } from "@/db/selects";
import { pay } from "@/lib/money";
import { useSubmitApplicationForm } from "@/modules/job/hooks/use-job-hook";

export default function ApplyDialog({
  job,
  label,
  acceptingJobs,
}: Readonly<{ job: PublicJob; label: string; acceptingJobs: boolean }>) {
  const [open, setOpen] = useState(false);
  const { form, onSubmit, isLoading } = useSubmitApplicationForm();

  return (
    <Dialog open={open || isLoading} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size='lg' className='w-full'>
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className='max-h-[90vh] overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>Apply for this job</DialogTitle>
          <DialogDescription className='break-words'>
            {job.title} · {pay(job.pay_amount, job.pay_type)}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            className='space-y-4'
            onSubmit={form.handleSubmit((values) => onSubmit(values, job.id))}
          >
            {!acceptingJobs && (
              <p
                role='note'
                className='rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900'
              >
                You have &ldquo;Accepting new jobs&rdquo; switched off.
                Employers will see that. You can still apply, or{" "}
                <Link href='/profile#availability' className='underline'>
                  switch it back on
                </Link>
                .
              </p>
            )}
            <FormField
              control={form.control}
              name='coverLetter'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Your message</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      className='min-h-32'
                      placeholder='Tell the employer why you suit this job and what you have done before.'
                    />
                  </FormControl>
                  <FormDescription>20 to 1000 characters.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                disabled={isLoading}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type='submit' disabled={isLoading}>
                {isLoading ? "Sending..." : "Send application"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
