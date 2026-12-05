"use client";
import { Heart } from "lucide-react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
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
      size='icon'
      aria-label={isSaved ? "Remove from saved jobs" : "Save job"}
      aria-pressed={isSaved}
      disabled={isPending}
      onClick={(e) => {
        // The heart may sit inside a link
        e.stopPropagation();
        e.preventDefault();
        if (!session && !isLoadingSession) return router.push("/login");
        toggle(jobId);
      }}
      className='size-8 shrink-0'
    >
      <Heart
        className={cn(
          "size-5",
          isSaved ? "fill-red-600 text-red-600" : "text-muted-foreground"
        )}
      />
    </Button>
  );
}
