"use client";
import { Lock } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import { Form } from "@/components/ui/form";
import type { JobFormData } from "../../config/job.config";
import BasicJobInformationSection from "../sections/create/basic-job-information-section";
import CreateJobFooter from "../sections/create/create-job-footer";
import CreateJobHeader from "../sections/create/create-job-header";
import JobPhotosSection from "../sections/create/job-photos-section";
import JobVisibilitySection from "../sections/create/job-visibility-section";
import LocationTimeSection from "../sections/create/location-time-section";
import PaymentBudgetSection from "../sections/create/payment-budget-section";
import SkillRequirementSection from "../sections/create/skill-requirement-section";

export default function JobForm({
  form,
  onSubmit,
  onInvalid,
  isLoading,
  locked = false,
  ...labels
}: Readonly<{
  form: UseFormReturn<JobFormData>;
  onSubmit: (values: JobFormData) => Promise<void>;
  onInvalid: () => void;
  isLoading: boolean;
  /** Pay, dates, schedule, location and job type can no longer change */
  locked?: boolean;
  title: string;
  description: string;
  submitLabel: string;
  busyLabel: string;
}>) {
  return (
    <Form {...form}>
      <form
        className='space-y-6 p-4 sm:p-6'
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
      >
        <CreateJobHeader
          title={labels.title}
          description={labels.description}
        />
        {locked && (
          <p
            role='note'
            className='flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900'
          >
            <Lock className='mt-0.5 h-4 w-4 shrink-0' />
            Someone has been accepted, so the job type, pay, work dates,
            schedule and location are locked.
          </p>
        )}
        <BasicJobInformationSection form={form} locked={locked} />
        <SkillRequirementSection form={form} />
        <LocationTimeSection form={form} locked={locked} />
        <PaymentBudgetSection form={form} locked={locked} />
        <JobVisibilitySection form={form} />
        <JobPhotosSection form={form} />
        <CreateJobFooter
          isSubmitting={isLoading}
          label={labels.submitLabel}
          busyLabel={labels.busyLabel}
        />
      </form>
    </Form>
  );
}
