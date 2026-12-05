"use client";
import { Suspense } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Skeleton } from "@/components/ui/skeleton";

function RowsSkeleton({ rows }: Readonly<{ rows: number }>) {
  return (
    <div className='space-y-3 p-4' aria-label='Loading'>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className='h-10 w-full bg-muted' />
      ))}
    </div>
  );
}

/** A section that loads, and fails, on its own. */
export default function Loaded({
  rows = 2,
  children,
}: Readonly<{ rows?: number; children: React.ReactNode }>) {
  return (
    <ErrorBoundary
      fallback={
        <p role='alert' className='p-4 text-sm text-destructive'>
          This could not be loaded. Reload the page to try again.
        </p>
      }
    >
      <Suspense fallback={<RowsSkeleton rows={rows} />}>{children}</Suspense>
    </ErrorBoundary>
  );
}
