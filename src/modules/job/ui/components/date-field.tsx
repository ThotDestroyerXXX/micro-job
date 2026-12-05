"use client";
import { startOfToday } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import PickedDate from "@/components/picked-date";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { JobFormData } from "../../config/job.config";

/** A day picked from a calendar. Past days cannot be chosen. */
export default function DateField({
  form,
  name,
  label,
  description,
}: Readonly<{
  form: UseFormReturn<JobFormData>;
  name: "start_date" | "end_date" | "expires_at";
  label: string;
  description?: string;
}>) {
  return (
    <FormField
      control={form.control}
      name={name}
      render={({ field }) => (
        <FormItem className='flex flex-col'>
          <FormLabel>{label}</FormLabel>
          <Popover>
            <PopoverTrigger asChild>
              <FormControl>
                <Button
                  variant='outline'
                  className='h-10 w-full justify-start font-normal'
                >
                  <CalendarIcon />
                  <PickedDate value={field.value} />
                </Button>
              </FormControl>
            </PopoverTrigger>
            <PopoverContent className='w-auto p-0' align='start'>
              <Calendar
                mode='single'
                // Choosing the chosen day again keeps it
                required
                selected={field.value}
                onSelect={field.onChange}
                disabled={(date: Date) => date < startOfToday()}
                autoFocus
              />
            </PopoverContent>
          </Popover>
          {description && <FormDescription>{description}</FormDescription>}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
