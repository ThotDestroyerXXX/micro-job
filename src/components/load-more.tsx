"use client";
import { Button } from "@/components/ui/button";

/** The button under a list that has more to show. Takes an infinite query. */
export default function LoadMore({
  query,
  label = "Load More",
}: Readonly<{
  query: {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
  label?: string;
}>) {
  if (!query.hasNextPage) return null;
  return (
    <div className='text-center'>
      <Button
        type='button'
        variant='outline'
        className='bg-white'
        onClick={() => query.fetchNextPage()}
        disabled={query.isFetchingNextPage}
      >
        {query.isFetchingNextPage ? "Loading..." : label}
      </Button>
    </div>
  );
}
