"use client";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Button } from "./ui/button";
import { useToggleSaveJob } from "@/modules/job/hooks/use-job-hook";

export default function HeartSave({
  jobId,
  isSaved,
}: Readonly<{
  jobId: string;
  isSaved: boolean;
}>) {
  const { toggle, isPending } = useToggleSaveJob();
  const { data: session, isPending: isLoadingSession } =
    authClient.useSession();
  const router = useRouter();
  return (
    <Button
      variant='ghost'
      size='sm'
      aria-label={isSaved ? "Remove from saved jobs" : "Save job"}
      aria-pressed={isSaved}
      disabled={isPending}
      onClick={(e) => {
        // The heart sits inside the card's link
        e.stopPropagation();
        e.preventDefault();
        if (!session && !isLoadingSession) return router.push("/login");
        toggle(jobId);
      }}
      className='p-2 hover:bg-red-50 shrink-0 transition-colors'
    >
      <Heart
        className={`h-5 w-5 transition-colors ${
          isSaved
            ? "text-red-500 fill-red-500 hover:text-red-600 hover:fill-red-600"
            : "text-gray-400 hover:text-red-500"
        }`}
      />
    </Button>
  );
}
