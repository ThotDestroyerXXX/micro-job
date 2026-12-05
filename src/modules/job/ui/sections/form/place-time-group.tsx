"use client";
import {
  useFieldArray,
  useFormState,
  useWatch,
  type UseFormReturn,
} from "react-hook-form";
import type { JobFormData } from "../../../config/job.config";
import DateField from "../../components/date-field";
import FormGroup from "../../components/form-group";
import { LocationFields } from "../../components/location-fields";
import { NonRecurringSchedule } from "../../components/non-recurring-schedule";
import { RecurringSchedule } from "../../components/recurring-schedule";

export default function PlaceTimeGroup({
  form,
  locked,
}: Readonly<{ form: UseFormReturn<JobFormData>; locked: boolean }>) {
  const { fields, append, remove } = useFieldArray({
    name: "schedule",
    control: form.control,
  });
  const { errors } = useFormState({ control: form.control, name: "schedule" });
  const scheduleError =
    errors.schedule?.root?.message ?? errors.schedule?.message;
  const jobType = useWatch({ control: form.control, name: "job_type" });
  const workplace = useWatch({ control: form.control, name: "location_type" });
  const Schedule =
    jobType === "Recurring" ? RecurringSchedule : NonRecurringSchedule;

  return (
    <FormGroup title='When and where'>
      <fieldset disabled={locked} className='min-w-0 space-y-5'>
        <LocationFields form={form} locationType={workplace} />
        <div className='grid gap-5 sm:grid-cols-2'>
          <DateField form={form} name='start_date' label='Start date' />
          <DateField form={form} name='end_date' label='End date' />
        </div>
        <Schedule form={form} fields={fields} append={append} remove={remove} />
        {scheduleError && (
          <p role='alert' className='text-xs text-destructive'>
            {scheduleError}
          </p>
        )}
      </fieldset>
    </FormGroup>
  );
}
