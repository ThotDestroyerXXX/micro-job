"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export default function CreateJobFooter({
  isSubmitting,
  label,
  busyLabel,
}: Readonly<{
  isSubmitting: boolean;
  label: string;
  busyLabel: string;
}>) {
  const router = useRouter();

  const cancel = () => {
    // Opened directly: there is no previous page of ours to return to
    if (window.history.length > 1) router.back();
    else router.push("/job/manage-applications");
  };

  return (
    <div className='flex justify-end gap-4 pb-8'>
      <Button type='button' variant='outline' size='lg' onClick={cancel}>
        Cancel
      </Button>
      <Button
        type='submit'
        disabled={isSubmitting}
        size='lg'
        className='min-w-[120px]'
      >
        {isSubmitting ? busyLabel : label}
      </Button>
    </div>
  );
}
