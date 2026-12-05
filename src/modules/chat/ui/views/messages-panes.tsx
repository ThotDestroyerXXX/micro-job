"use client";
import { useSelectedLayoutSegment } from "next/navigation";
import Loaded from "@/components/loaded";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import ConversationsView from "./conversations-view";

/** From here up the list and the open conversation are side by side. */
const BESIDE = "(min-width: 64rem)";

/**
 * The conversation list beside the open conversation. On narrower screens they
 * are two screens: the list until a conversation is opened.
 */
export default function MessagesPanes({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const open = useSelectedLayoutSegment();
  const beside = useMediaQuery(BESIDE);

  return (
    // The window less the navigation above and, on a phone, below. The page
    // leaves more room below than the phone's navigation takes: 3.5625rem
    <div className='mx-auto flex max-w-6xl max-sm:-mb-[calc(1.4375rem-env(safe-area-inset-bottom))] max-sm:h-[calc(100dvh-8.5625rem-env(safe-area-inset-bottom))] sm:h-[calc(100dvh-5rem)] sm:p-4'>
      <div className='flex min-h-0 min-w-0 flex-1 overflow-hidden bg-card sm:rounded-md sm:border'>
        <div
          className={cn(
            "flex min-h-0 w-full flex-col lg:w-80 lg:shrink-0 lg:border-r",
            open && "max-lg:hidden"
          )}
        >
          <Loaded rows={5}>
            <ConversationsView
              openId={open}
              // A list nobody can see does not keep asking
              watching={!open || beside}
            />
          </Loaded>
        </div>
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 flex-col",
            !open && "max-lg:hidden"
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
