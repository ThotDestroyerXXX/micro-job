import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ScheduleProps } from "./schedule-props";

/** One set of working hours; the weekday follows from the dates. */
export function NonRecurringSchedule({
  form,
  fields,
  append,
  remove,
}: Readonly<ScheduleProps>) {
  if (fields.length === 0) {
    return (
      <Button
        type='button'
        onClick={() =>
          append({ day: "Monday", start_time: "09:00", end_time: "17:00" })
        }
        variant='outline'
        className='w-full'
      >
        <Plus />
        Add working hours
      </Button>
    );
  }

  return (
    <fieldset className='space-y-3 rounded-md border p-4'>
      <div className='flex items-center justify-between gap-3'>
        <p className='text-sm font-medium'>Working hours</p>
        <Button
          type='button'
          onClick={() => remove(0)}
          variant='ghost'
          size='icon'
          className='size-8'
          aria-label='Remove working hours'
        >
          <Trash2 />
        </Button>
      </div>
      <div className='grid gap-4 sm:grid-cols-2'>
        {(
          [
            ["start_time", "Start time"],
            ["end_time", "End time"],
          ] as const
        ).map(([key, label]) => (
          <FormField
            key={`${fields[0].id}-${key}`}
            control={form.control}
            name={`schedule.0.${key}` as const}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{label}</FormLabel>
                <FormControl>
                  <Input {...field} type='time' step='60' />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        ))}
      </div>
    </fieldset>
  );
}
