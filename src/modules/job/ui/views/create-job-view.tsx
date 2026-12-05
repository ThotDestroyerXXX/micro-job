"use client";
import PageHeader from "@/components/page-header";
import { useJobForm } from "../../hooks/use-job-hook";
import { duplicateValues, EditableJob } from "../../utils/job-form";
import JobStepsForm from "./job-steps-form";

export default function CreateJobView({
  source,
}: Readonly<{
  /** A job to start from, when duplicating */
  source?: EditableJob;
}>) {
  const state = useJobForm(source && duplicateValues(source));
  return (
    <main className='mx-auto min-h-screen max-w-3xl space-y-4 p-4 sm:p-6'>
      <PageHeader
        title='Post a job'
        description={
          source ? "Check the copied details and set the new dates." : undefined
        }
      />
      <JobStepsForm {...state} filled={!!source} />
    </main>
  );
}
