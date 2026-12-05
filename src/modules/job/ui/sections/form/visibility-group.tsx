"use client";
import type { UseFormReturn } from "react-hook-form";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import type { JobFormData } from "../../../config/job.config";
import DateField from "../../components/date-field";
import FormGroup from "../../components/form-group";

export default function VisibilityGroup({
  form,
}: Readonly<{ form: UseFormReturn<JobFormData> }>) {
  return (
    <FormGroup title='Visibility'>
      <FormField
        control={form.control}
        name='is_visible'
        render={({ field }) => (
          <FormItem className='flex items-center justify-between gap-4 rounded-md border p-4'>
            <div className='space-y-1'>
              <FormLabel>Show in search</FormLabel>
              <FormDescription>
                When off, only you and people who already applied can see the
                job.
              </FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
      <DateField
        form={form}
        name='expires_at'
        label='Application deadline'
        description='The job stops taking applications after this day.'
      />
    </FormGroup>
  );
}
