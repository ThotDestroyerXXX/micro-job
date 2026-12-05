import Link from "next/link";
import { Control } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { AGREEMENT } from "@/modules/legal/config/legal";
import type { RegisterFormData } from "../../config/auth-form.config";

export default function TermsCheckbox({
  control,
}: Readonly<{ control: Control<RegisterFormData> }>) {
  return (
    <FormField
      control={control}
      name='agreed'
      render={({ field }) => (
        <FormItem className='col-span-2 gap-2'>
          <div className='flex items-start gap-2'>
            <FormControl>
              <input
                type='checkbox'
                className='mt-0.5 h-4 w-4 shrink-0'
                checked={field.value}
                onChange={(event) => field.onChange(event.target.checked)}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            </FormControl>
            <FormLabel className='font-normal leading-snug'>
              {AGREEMENT}
            </FormLabel>
          </div>
          {/* A new tab, so that nothing typed is lost */}
          <p className='pl-6 text-sm'>
            Read the{" "}
            <Link href='/terms' target='_blank' className='text-blue-600'>
              Terms of Service
            </Link>{" "}
            and the{" "}
            <Link href='/privacy' target='_blank' className='text-blue-600'>
              Privacy Policy
            </Link>
            .
          </p>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
