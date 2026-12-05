import { useId } from "react";
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { DAYS } from "@/db/enums";
import type { ScheduleProps } from "./schedule-props";

const HOURS = { start_time: "09:00", end_time: "17:00" };

/** The weekdays a recurring job takes, each with its own hours. */
export function RecurringSchedule({
  form,
  fields,
  append,
  remove,
}: Readonly<ScheduleProps>) {
  const id = useId();

  const setWeekdays = () => {
    remove();
    append(DAYS.slice(0, 5).map((day) => ({ day, ...HOURS })));
  };

  return (
    <fieldset className='space-y-3'>
      <legend className='mb-2 text-sm font-medium'>Weekly schedule</legend>
      <div className='divide-y rounded-md border'>
        {DAYS.map((day) => {
          const index = fields.findIndex(
            (_, at) => form.getValues(`schedule.${at}.day`) === day
          );
          const on = index !== -1;

          return (
            <div key={day} className='space-y-3 p-3'>
              <div className='flex items-center gap-3'>
                <Switch
                  id={`${id}-${day}`}
                  checked={on}
                  onCheckedChange={() =>
                    on ? remove(index) : append({ day, ...HOURS })
                  }
                />
                <Label htmlFor={`${id}-${day}`}>{day}</Label>
              </div>
              {on && (
                <div className='grid grid-cols-2 gap-3'>
                  {(
                    [
                      ["start_time", "Start time"],
                      ["end_time", "End time"],
                    ] as const
                  ).map(([key, label]) => (
                    <FormField
                      key={`${fields[index].id}-${key}`}
                      control={form.control}
                      name={`schedule.${index}.${key}` as const}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className='text-xs'>{label}</FormLabel>
                          <FormControl>
                            <Input {...field} type='time' />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className='flex flex-wrap gap-2'>
        <Button type='button' variant='outline' size='sm' onClick={setWeekdays}>
          Weekdays, 9 to 5
        </Button>
        <Button type='button' variant='ghost' size='sm' onClick={() => remove()}>
          Clear all
        </Button>
      </div>
    </fieldset>
  );
}
