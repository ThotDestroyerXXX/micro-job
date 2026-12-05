"use client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

/** Leaves a form without saving. */
export default function CancelButton() {
  const router = useRouter();
  const cancel = () => {
    // Opened directly: there is no previous page of ours to return to
    if (window.history.length > 1) router.back();
    else router.push("/job/manage-applications");
  };

  return (
    <Button type='button' variant='ghost' size='lg' onClick={cancel}>
      Cancel
    </Button>
  );
}
