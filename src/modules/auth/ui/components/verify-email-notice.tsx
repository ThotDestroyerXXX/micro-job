import { MailCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import VerifyEmailButton from "@/modules/profile/ui/components/verify-email-button";

/** Shown instead of something only people with a proven email may do. */
export default function VerifyEmailNotice({
  title,
}: Readonly<{ title: string }>) {
  return (
    <div className='mx-auto max-w-lg p-6'>
      <Card className='items-center gap-3 border-0 bg-white p-8 text-center shadow-lg'>
        <MailCheck className='h-10 w-10 text-blue-600' />
        <h1 className='text-xl font-bold text-gray-900'>{title}</h1>
        <p className='text-sm text-gray-600'>
          We email you a code. It keeps made-up accounts off the site.
        </p>
        <VerifyEmailButton label='Email me a code' />
      </Card>
    </div>
  );
}
