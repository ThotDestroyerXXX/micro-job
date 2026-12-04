"use client";
import { useJobForm } from "../../hooks/use-job-hook";
import { duplicateValues, EditableJob } from "../../utils/job-form";
import JobForm from "./job-form";

export default function CreateJobView({
  source,
}: Readonly<{
  /** A job to start from, when duplicating */
  source?: EditableJob;
}>) {
  const state = useJobForm(source && duplicateValues(source));
  return (
    <JobForm
      {...state}
      title='Post a Job'
      description={
        source
          ? "Check the copied details and set the new dates"
          : "Create a new job posting to find the right worker"
      }
      submitLabel='Post Job'
      busyLabel='Posting...'
    />
  );
}
