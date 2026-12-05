"use client";
import PageHeader from "@/components/page-header";
import { useEditJobForm } from "../../hooks/use-job-hook";
import type { EditableJob } from "../../utils/job-form";
import JobForm from "./job-form";

export default function EditJobView({
  editable,
}: Readonly<{ editable: EditableJob }>) {
  const state = useEditJobForm(editable);
  return (
    <main className='mx-auto min-h-screen max-w-3xl space-y-4 p-4 sm:p-6'>
      <PageHeader
        title='Edit job'
        description={
          editable.locked
            ? `${editable.filled} accepted. Text and photos can still change.`
            : "Applicants are told when pay, dates, schedule or location change."
        }
      />
      <JobForm {...state} locked={editable.locked} />
    </main>
  );
}
