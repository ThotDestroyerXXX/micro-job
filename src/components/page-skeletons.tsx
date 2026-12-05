import { Skeleton } from "@/components/ui/skeleton";

const Block = ({ className }: Readonly<{ className: string }>) => (
  <Skeleton className={`rounded-lg bg-gray-200 ${className}`} />
);

export function JobListSkeleton() {
  return (
    <div className='space-y-2' aria-label='Loading'>
      {[0, 1, 2, 3].map((item) => (
        <Block key={item} className='h-32' />
      ))}
    </div>
  );
}

export function JobDetailSkeleton() {
  return (
    <div
      className='mx-auto grid max-w-6xl gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_20rem]'
      aria-label='Loading'
    >
      <Block className='h-[32rem]' />
      <div className='space-y-4'>
        <Block className='h-44' />
        <Block className='h-60' />
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className='mx-auto max-w-7xl space-y-6 p-4 sm:p-6' aria-label='Loading'>
      <Block className='h-14 w-2/3 sm:w-1/3' />
      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]'>
        <div className='space-y-6'>
          <Block className='h-56' />
          <Block className='h-72' />
        </div>
        <div className='space-y-6'>
          <Block className='h-48' />
          <Block className='h-40' />
        </div>
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className='max-w-7xl mx-auto p-6 space-y-6' aria-label='Loading'>
      <Block className='h-16 w-1/2' />
      <Block className='h-40' />
      <Block className='h-72' />
    </div>
  );
}
