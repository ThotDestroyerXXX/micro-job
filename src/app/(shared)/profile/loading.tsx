import { Skeleton } from "@/components/ui/skeleton";

/** Only the sections: the menu beside them stays. */
export default function Loading() {
  return (
    <div className='space-y-4' aria-label='Loading'>
      <Skeleton className='h-12 w-1/2 bg-muted' />
      <Skeleton className='h-48 bg-muted' />
      <Skeleton className='h-32 bg-muted' />
    </div>
  );
}
