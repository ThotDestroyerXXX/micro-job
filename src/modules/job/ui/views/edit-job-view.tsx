"use client";
import { useEditJobForm } from "../../hooks/use-job-hook";
import type { EditableJob } from "../../utils/job-form";
import JobForm from "./job-form";

export default function EditJobView({
  editable,
}: Readonly<{ editable: EditableJob }>) {
  const state = useEditJobForm(editable);
  return (
    <JobForm
      {...state}
      locked={editable.locked}
      title='Edit Job'
      description={
        editable.locked
          ? `${editable.filled} accepted. Text and photos can still change.`
          : "Applicants are told when pay, dates, schedule or location change"
      }
      submitLabel='Save Changes'
      busyLabel='Saving...'
    />
  );
}
