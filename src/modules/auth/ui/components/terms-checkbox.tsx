import Link from "next/link";
import { Control } from "react-hook-form";
import { Checkbox } from "@/components/ui/checkbox";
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
        <FormItem className='gap-2 sm:col-span-2'>
          <div className='flex items-start gap-2'>
            <FormControl>
              <Checkbox
                className='mt-0.5'
                checked={field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            </FormControl>
            <FormLabel className='font-normal leading-snug'>
              {AGREEMENT}
            </FormLabel>
          </div>
          {/* A new tab, so that nothing typed is lost */}
          <p className='pl-6 text-sm text-muted-foreground'>
            Read the{" "}
            <Link href='/terms' target='_blank' className='text-primary underline'>
              Terms of Service
            </Link>{" "}
            and the{" "}
            <Link href='/privacy' target='_blank' className='text-primary underline'>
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
