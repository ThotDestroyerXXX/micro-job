import { useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * Reads the page again from the server, and only then does what follows, so
 * that a form does not close onto what was there before it was saved.
 */
export function useRefreshThen() {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const refreshThen = (then: () => void) =>
    startTransition(() => {
      router.refresh();
      then();
    });
  return { isRefreshing, refreshThen };
}
