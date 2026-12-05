"use client";
import { Lock } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import type { JobFormData } from "../../config/job.config";
import CancelButton from "../components/cancel-button";
import BasicsGroup from "../sections/form/basics-group";
import PayGroup from "../sections/form/pay-group";
import PhotosGroup from "../sections/form/photos-group";
import PlaceTimeGroup from "../sections/form/place-time-group";
import SkillsGroup from "../sections/form/skills-group";
import VisibilityGroup from "../sections/form/visibility-group";

/** Every part of a job on one page, for changing one of them quickly. */
export default function JobForm({
  form,
  onSubmit,
  onInvalid,
  isLoading,
  locked,
}: Readonly<{
  form: UseFormReturn<JobFormData>;
  onSubmit: (values: JobFormData) => Promise<void>;
  onInvalid: () => void;
  isLoading: boolean;
  /** Pay, dates, schedule, location and job type can no longer change */
  locked: boolean;
}>) {
  return (
    <Form {...form}>
      <form
        noValidate
        className='space-y-4'
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
      >
        {locked && (
          <p
            role='note'
            className='flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900'
          >
            <Lock className='mt-0.5 size-4 shrink-0' />
            Someone has been accepted, so the job type, pay, work dates,
            schedule and location are locked.
          </p>
        )}
        <div className='divide-y rounded-md border bg-card'>
          <BasicsGroup form={form} locked={locked} />
          <SkillsGroup form={form} />
          <PlaceTimeGroup form={form} locked={locked} />
          <PayGroup form={form} locked={locked} />
          <VisibilityGroup form={form} />
          <PhotosGroup form={form} />
        </div>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <CancelButton />
          <Button type='submit' size='lg' disabled={isLoading}>
            {isLoading ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
