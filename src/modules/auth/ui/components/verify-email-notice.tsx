import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
} from "@/components/ui/empty";
import VerifyEmailButton from "@/modules/profile/ui/components/verify-email-button";

/** Shown instead of something only people with a proven email may do. */
export default function VerifyEmailNotice({
  title,
}: Readonly<{ title: string }>) {
  return (
    <main className='mx-auto min-h-[60vh] max-w-lg p-4 sm:p-6'>
      <Empty className='rounded-md border bg-card'>
        <EmptyHeader>
          <h1 className='text-xl font-semibold'>{title}</h1>
          <EmptyDescription>
            We email you a code. It keeps made-up accounts off the site.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <VerifyEmailButton label='Email me a code' />
        </EmptyContent>
      </Empty>
    </main>
  );
}
