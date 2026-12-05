"use client";
import type { UseFormReturn } from "react-hook-form";
import SelectForm from "@/components/select-form";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { JOB_CATEGORIES, JOB_TYPES } from "@/db/enums";
import { CategoryIcon } from "@/lib/job-categories";
import type { JobFormData } from "../../../config/job.config";
import FormGroup from "../../components/form-group";

export default function BasicsGroup({
  form,
  locked,
}: Readonly<{ form: UseFormReturn<JobFormData>; locked: boolean }>) {
  return (
    <FormGroup title='Basics' description='What needs doing.'>
      <FormField
        control={form.control}
        name='title'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Job title</FormLabel>
            <FormControl>
              <Input
                placeholder='For example: carry groceries to a flat'
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='category'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Category</FormLabel>
            <Select onValueChange={field.onChange} defaultValue={field.value}>
              <FormControl>
                <SelectTrigger className='w-full'>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {JOB_CATEGORIES.map((category) => (
                  <SelectItem key={category} value={category}>
                    <CategoryIcon category={category} />
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className='grid gap-5 sm:grid-cols-2'>
        <fieldset disabled={locked} className='min-w-0'>
          <FormField
            control={form.control}
            name='job_type'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Job type</FormLabel>
                <SelectForm field={field} list={JOB_TYPES} />
                <FormMessage />
              </FormItem>
            )}
          />
        </fieldset>
        <FormField
          control={form.control}
          name='workers_needed'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Workers needed</FormLabel>
              <FormControl>
                <Input
                  type='number'
                  min='1'
                  placeholder='1'
                  {...field}
                  onChange={(e) => field.onChange(Number(e.target.value))}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={form.control}
        name='short_description'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Short description</FormLabel>
            <FormControl>
              <Input placeholder='One sentence about the work' {...field} />
            </FormControl>
            <FormDescription>Shown in search results.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='description'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Description</FormLabel>
            <FormControl>
              <Textarea
                placeholder='What has to be done, what to bring and anything else worth knowing.'
                className='min-h-32'
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </FormGroup>
  );
}
