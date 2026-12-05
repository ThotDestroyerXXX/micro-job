"use client";
import { useWatch, type UseFormReturn } from "react-hook-form";
import SelectForm from "@/components/select-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { PAYMENT_METHODS, PAYMENT_TYPES } from "@/db/enums";
import type { JobFormData } from "../../../config/job.config";
import FormGroup from "../../components/form-group";

export default function PayGroup({
  form,
  locked,
}: Readonly<{ form: UseFormReturn<JobFormData>; locked: boolean }>) {
  const hourly =
    useWatch({ control: form.control, name: "pay_type" }) === "Hourly";

  return (
    <FormGroup title='Pay'>
      <fieldset disabled={locked} className='min-w-0 space-y-5'>
        <div className='grid gap-5 sm:grid-cols-2'>
          <FormField
            control={form.control}
            name='pay_type'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Pay type</FormLabel>
                <SelectForm field={field} list={PAYMENT_TYPES} />
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='pay_amount'
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {hourly ? "Amount per hour" : "Total amount"}
                </FormLabel>
                <div className='relative'>
                  <span
                    aria-hidden
                    className='absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground'
                  >
                    $
                  </span>
                  <FormControl>
                    <Input
                      type='number'
                      step='0.01'
                      min='0'
                      placeholder='0.00'
                      className='pl-7'
                      {...field}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                    />
                  </FormControl>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name='preferred_payment_method'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Payment method</FormLabel>
              <SelectForm field={field} list={PAYMENT_METHODS} />
              <FormMessage />
            </FormItem>
          )}
        />
      </fieldset>
    </FormGroup>
  );
}
